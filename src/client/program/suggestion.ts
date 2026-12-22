// Looking through changes someone sent from their fork
import { syntaxHighlighting } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { EditorView, lineNumbers } from "@codemirror/view";
import { unifiedMergeView } from "@codemirror/merge";
import { classHighlighter } from "@lezer/highlight";
import { api } from "../account/account.ts";
import { ago } from "../ago.ts";
import { languageFor, loadLanguage } from "../editor/Editor.tsx";
import "../editor/editor.css";
import { isBlocks, isFolder, mainKey, type Files } from "../editor/files.ts";
import { merge } from "./merge.ts";
import { picks } from "../page.ts";
import { button, link, make, person } from "./parts.ts";
import { askReport } from "../popup.ts";
import { send } from "../send.ts";
import { tell } from "../tell.ts";
import { state, type Links } from "./suggestions.ts";
import { here, onLeave } from "../visit.ts";

type ToCode = (text: string, path: string, files: Files) => string;
type Program = { id: string; updated: number; canSave: boolean; files: Record<string, string> };

/** Someone saved the program after you opened this */
export const moved = (done: Awaited<ReturnType<typeof api>>) => done.error && done.data.updated ? { error: "The program changed. Reload to see the newest code.", kind: "caution" as const } : done;

export async function openSuggestion(box: HTMLElement, program: Program, n: string, to: Links) {
  const at = `/programs/${program.id}/suggestions/${encodeURIComponent(n)}`;
  const { data: s, error } = await api(at);
  if (error) return void tell(error);
  const paths = Object.keys({ ...s.files, ...s.base, ...program.files });
  const toCode = await readyDiffs(s.closed ? [] : paths);

  const by = make("p", "quiet");
  by.append("By ", person(s.by, s.byNick, to.person(s.by)));
  if (s.forkId) by.append(", from ", link("their fork", to.program(s.forkId)));
  by.append(`. ${s.closed ? state(s) : "Sent"} ${ago(new Date(s.closed ?? s.updated))}.`);
  const top = [make("h2", "suggestion-note", s.note), by];
  const report = button(s.reported ? "Reported" : "Report", "btn-second", async () => {
    if (!document.getElementById("you")) return location.assign("/account");
    if (!await askReport("suggestion", s.byNick || s.by, async (reason, details) => (await api(at + "/report", { reason, details })).error)) return;
    report.disabled = true;
    report.firstElementChild!.textContent = "Reported";
  });
  report.disabled = s.reported;
  const buttons = make("div", "program-do");
  if (s.closed) {
    if (!s.isMine) buttons.append(report);
    return box.replaceChildren(...top, buttons);
  }

  const map = (files: object): Files => new Map(Object.entries(files));
  const base = map(s.base), now = map(program.files), theirs = map(s.files);
  const clash = make("div"), diffs = make("div");

  const answer = async (b: HTMLElement, call: () => ReturnType<typeof api>) => { if (await send(b, async () => moved(await call()))) to.done(); };

  const views: EditorView[] = [];
  onLeave(() => views.forEach(v => v.destroy()));
  const { clashes } = merge(base, now, theirs, "theirs");
  let files: Files;
  const show = (keep: "now" | "theirs") => {
    files = merge(base, now, theirs, keep).files;
    for (const v of views.splice(0)) v.destroy();
    showDiffs(diffs, now, files, views, toCode);
  };
  const accept = button("Accept", "btn-main", () => answer(accept, () =>
    api(`/programs/${program.id}/files`, { base: program.updated, files: Object.fromEntries(files), suggestion: s.id, seen: s.updated }, "PUT")));
  const close = button(program.canSave ? "Decline" : "Take it back", "btn-second", () => answer(close, () => api(at + "/close", {})));
  if (program.canSave) buttons.append(accept);
  if (program.canSave || s.isMine) buttons.append(close);
  if (!s.isMine) buttons.append(report);

  if (clashes.length && program.canSave) {
    accept.disabled = true;
    picks(clash, "Files you both changed", ["Keep current", "Use suggested"], undefined, word => {
      accept.disabled = false;
      show(word === "Keep current" ? "now" : "theirs");
    });
  }
  box.replaceChildren(...top, buttons, clash, diffs);
  show("theirs");
}

/** Gets what showDiffs needs for these files, and gives back its toCode */
export async function readyDiffs(paths: string[]): Promise<ToCode> {
  await here(Promise.all(paths.map(loadLanguage)));
  if (!paths.some(isBlocks)) return text => text;
  await here(loadLanguage("a.pjs"));
  return (await here(import("../editor/Blocks.tsx"))).toCode; // blocks are easier to read as code
}

export function showDiffs(box: HTMLElement, before: Files, after: Files, views: EditorView[], toCode: ToCode, same = "The program already has all of this.") {
  const changed = [...new Set([...before.keys(), ...after.keys()])].filter(p => before.get(p) !== after.get(p)).sort();
  if (!changed.length) return box.replaceChildren(make("p", "quiet", same));
  box.replaceChildren(...changed.map(path => {
    const read = (files: Files) => { const text = files.get(path); return text && isBlocks(path) ? toCode(text, path, files) : text; };
    const old = read(before), text = read(after);
    const part = make("section", "diff editor"), top = make("h3", "", path === mainKey ? "Main file" : path);
    if (old === undefined || text === undefined) top.append(make("span", "quiet", old === undefined ? " New" : " Deleted"));
    part.append(top);
    if (!isFolder(path)) views.push(new EditorView({
      parent: part,
      doc: text ?? "",
      extensions: [
        lineNumbers(), EditorState.readOnly.of(true), EditorView.editable.of(false), EditorView.lineWrapping,
        EditorView.contentAttributes.of({ "aria-label": path, tabindex: "0" }),
        syntaxHighlighting(classHighlighter), languageFor(isBlocks(path) ? "a.pjs" : path),
        unifiedMergeView({ original: old ?? "", mergeControls: false, deletedChunkMaxLines: Infinity, collapseUnchanged: { margin: 3, minSize: 4 } }),
      ],
    }));
    return part;
  }));
}
