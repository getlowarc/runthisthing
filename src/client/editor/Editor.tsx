// CodeMirror, with a separate undo history and cursor for each file
import { autocompletion } from "@codemirror/autocomplete";
import { indentWithTab } from "@codemirror/commands";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { foldedRanges, foldEffect, forceParsing, indentUnit, syntaxHighlighting, unfoldEffect } from "@codemirror/language";
import { Compartment, EditorState, Prec, type Extension } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { classHighlighter } from "@lezer/highlight";
import { basicSetup } from "codemirror";
import { useEffect, useRef, type RefObject } from "react";
import type { Settings } from "../../programSettings.ts";
import { commentFolds, foldedLines, foldsFrom, keepFolds, readFolds } from "./folds.ts";
import { indentLines } from "./indent.ts";
import { tools } from "./tools.ts";

export type States = Map<string, EditorState>;
type Props = {
  id: string; // what you closed gets kept under this
  path: string;
  text: string;
  states: States;
  view: RefObject<EditorView | null>;
  settings: Settings;
  onChange: (path: string, text: string) => void;
  onRun: () => void;
};

const languages = new Map<string, () => Extension>([["html", html], ["css", css], ["js", javascript], ["mjs", javascript], ["ts", () => javascript({ typescript: true })], ["pjs", javascript], ["p5", javascript]]);
// these only download once you open one
const loadC = (kind: "c" | "cpp" | "csharp") => async () => { const [{ StreamLanguage }, modes] = await Promise.all([import("@codemirror/language"), import("@codemirror/legacy-modes/mode/clike")]); return () => [StreamLanguage.define(modes[kind]), indentUnit.of("    ")]; };
const later = new Map<string, () => Promise<() => Extension>>([
  ["py", async () => { const { python } = await import("@codemirror/lang-python"); return () => [python(), indentUnit.of("    ")]; }],
  ["sql", async () => { const { sql, SQLite } = await import("@codemirror/lang-sql"); return () => sql({ dialect: SQLite }); }],
  ["lua", async () => { const [{ StreamLanguage }, { lua }] = await Promise.all([import("@codemirror/language"), import("@codemirror/legacy-modes/mode/lua")]); return () => StreamLanguage.define(lua); }],
  ["rb", async () => { const [{ StreamLanguage }, { ruby }] = await Promise.all([import("@codemirror/language"), import("@codemirror/legacy-modes/mode/ruby")]); return () => StreamLanguage.define(ruby); }],
  ["glsl", async () => { const [{ StreamLanguage }, { shader }] = await Promise.all([import("@codemirror/language"), import("@codemirror/legacy-modes/mode/clike")]); return () => [StreamLanguage.define(shader), indentUnit.of("    ")]; }],
  ["c", loadC("c")], ["h", loadC("cpp")], ["cpp", loadC("cpp")], ["cc", loadC("cpp")], ["hpp", loadC("cpp")], ["cs", loadC("csharp")],
  ["json", async () => (await import("@codemirror/lang-json")).json],
  ["md", async () => (await import("@codemirror/lang-markdown")).markdown],
]);
const kindOf = (path: string) => path.split(".").pop()!.toLowerCase();
/** languageFor only has the language once this is done. Without internet the code just has no colors */
export const loadLanguage = async (path: string) => {
  const kind = kindOf(path);
  if (languages.has(kind) || !later.has(kind)) return;
  try { languages.set(kind, await later.get(kind)!()); } catch {}
};
export const languageFor = (path: string) => languages.get(kindOf(path))?.() ?? [];
const language = new Compartment(), options = new Compartment();
const optionsFrom = ({ indent, wrap, brackets, hints }: Settings): Extension => [
  indent ? [indentUnit.of(indent === "tab" ? "\t" : " ".repeat(+indent)), EditorState.tabSize.of(+indent || 4)] : [],
  wrap ? EditorView.lineWrapping : [],
  brackets ? [] : EditorState.languageData.of(() => [{ closeBrackets: { brackets: [] } }]),
  hints ? [] : autocompletion({ activateOnTyping: false }),
];

export function Editor(props: Props) {
  const box = useRef<HTMLDivElement>(null);
  const now = useRef(props);
  now.current = props;
  const { path, text, states, view, settings } = props;

  useEffect(() => {
    view.current = new EditorView({ parent: box.current! });
    return () => { view.current?.destroy(); view.current = null; };
  }, []);

  useEffect(() => {
    const run = () => { now.current.onRun(); return true; };
    const kept = states.has(path) ? undefined : readFolds(now.current.id)[path];
    const state = states.get(path) ?? EditorState.create({
      doc: text,
      extensions: [
        Prec.highest(keymap.of([{ key: "Mod-Enter", run }])),
        Prec.highest(options.of([])),
        basicSetup,
        indentLines,
        commentFolds,
        tools,
        keymap.of([indentWithTab]),
        syntaxHighlighting(classHighlighter),
        language.of([]),
        EditorView.contentAttributes.of({ "aria-label": "Code" }),
        EditorView.updateListener.of(u => {
          const { path, states, onChange } = now.current;
          states.set(path, u.state);
          if (u.docChanged) onChange(path, u.state.doc.toString());
          if (u.docChanged && foldedRanges(u.startState).size || u.transactions.some(t => t.effects.some(e => e.is(foldEffect) || e.is(unfoldEffect)))) {
            const { [path]: _, ...all } = readFolds(now.current.id), kept = foldedLines(u.state);
            keepFolds(now.current.id, kept.length ? { ...all, [path]: kept } : all);
          }
        }),
      ],
    });
    view.current!.setState(state);
    view.current!.dispatch({
      effects: [language.reconfigure(languageFor(path)), options.reconfigure(optionsFrom(settings))],
    });
    const close = () => {
      const v = view.current;
      if (!kept || !v || now.current.path !== path) return;
      forceParsing(v, v.state.doc.length, 200);
      const folds = foldsFrom(v.state, kept);
      if (folds.length) v.dispatch({ effects: folds.map(f => foldEffect.of(f)) });
    };
    if (languages.has(kindOf(path))) close();
    // back to your cursor. CodeMirror's own scrollIntoView moves the whole page too
    view.current!.requestMeasure({
      read: v => { const line = v.lineBlockAt(state.selection.main.head); return line.top + (line.height - v.scrollDOM.clientHeight) / 2; },
      write: (top, v) => { v.scrollDOM.scrollTop = top; },
    });
    if (!languages.has(kindOf(path))) void loadLanguage(path).then(() => { if (now.current.path === path) view.current?.dispatch({ effects: language.reconfigure(languageFor(path)) }); close(); });
  }, [path]);

  useEffect(() => view.current!.dispatch({ effects: options.reconfigure(optionsFrom(settings)) }), [settings]);

  return <div className="editor" ref={box} />;
}
