// CodeMirror, with a separate undo history and cursor for each file
import { indentWithTab } from "@codemirror/commands";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { indentUnit, syntaxHighlighting } from "@codemirror/language";
import { Compartment, EditorState, Prec, type Extension } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { classHighlighter } from "@lezer/highlight";
import { basicSetup } from "codemirror";
import { useEffect, useRef, type RefObject } from "react";

export type States = Map<string, EditorState>;
type Props = {
  path: string;
  text: string;
  states: States;
  view: RefObject<EditorView | null>;
  onChange: (path: string, text: string) => void;
  onRun: () => void;
};

const languages = new Map<string, () => Extension>([["html", html], ["css", css], ["js", javascript], ["mjs", javascript], ["ts", () => javascript({ typescript: true })], ["pjs", javascript]]);
// these only download once you open one
const later = new Map<string, () => Promise<() => Extension>>([
  ["py", async () => { const { python } = await import("@codemirror/lang-python"); return () => [python(), indentUnit.of("    ")]; }],
  ["sql", async () => { const { sql, SQLite } = await import("@codemirror/lang-sql"); return () => sql({ dialect: SQLite }); }],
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
const language = new Compartment();

export function Editor(props: Props) {
  const box = useRef<HTMLDivElement>(null);
  const now = useRef(props);
  now.current = props;
  const { path, text, states, view } = props;

  useEffect(() => {
    view.current = new EditorView({ parent: box.current! });
    return () => { view.current?.destroy(); view.current = null; };
  }, []);

  useEffect(() => {
    const run = () => { now.current.onRun(); return true; };
    const state = states.get(path) ?? EditorState.create({
      doc: text,
      extensions: [
        Prec.highest(keymap.of([{ key: "Mod-Enter", run }])),
        basicSetup,
        keymap.of([indentWithTab]),
        syntaxHighlighting(classHighlighter),
        language.of([]),
        EditorView.contentAttributes.of({ "aria-label": "Code" }),
        EditorView.updateListener.of(u => {
          const { path, states, onChange } = now.current;
          states.set(path, u.state);
          if (u.docChanged) onChange(path, u.state.doc.toString());
        }),
      ],
    });
    view.current!.setState(state);
    view.current!.dispatch({
      effects: [language.reconfigure(languageFor(path)), EditorView.scrollIntoView(state.selection.main, { y: "center" })],
    });
    if (!languages.has(kindOf(path))) void loadLanguage(path).then(() => { if (now.current.path === path) view.current?.dispatch({ effects: language.reconfigure(languageFor(path)) }); });
  }, [path]);

  return <div className="editor" ref={box} />;
}
