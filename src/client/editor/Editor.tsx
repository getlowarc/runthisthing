// CodeMirror, with a separate undo history and cursor for each file
import { indentWithTab } from "@codemirror/commands";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { markdown } from "@codemirror/lang-markdown";
import { python } from "@codemirror/lang-python";
import { sql, SQLite } from "@codemirror/lang-sql";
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

const languages = new Map<string, () => Extension>([["html", html], ["css", css], ["js", javascript], ["mjs", javascript], ["ts", () => javascript({ typescript: true })], ["pjs", javascript], ["py", () => [python(), indentUnit.of("    ")]], ["sql", () => sql({ dialect: SQLite })], ["json", json], ["md", markdown]]);
export const languageFor = (path: string) => languages.get(path.split(".").pop()!.toLowerCase())?.() ?? [];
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
  }, [path]);

  return <div className="editor" ref={box} />;
}
