// Changes people sent from their forks: the list, and looking through one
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
import { button, handle, link, make, person, send } from "./parts.ts";
import { here, onLeave } from "../visit.ts";

type Program = { id: string; updated: number; canSave: boolean; files: Record<string, string> };
type Links = { suggestion: (n: number) => string; person: (name: string) => string; program: (id: string) => string; done: () => void };

const state = (s: { closed: number | null; accepted: number }) => s.accepted ? "Accepted" : s.closed ? "Closed" : "Open";

export async function listSuggestions(box: HTMLElement, id: string, to: Links) {
  const { data, error } = await api(`/programs/${id}/suggestions`);
  if (error || !data.length) return box.replaceChildren(make("p", "quiet", error || "No suggestions yet."));
  const list = make("ul", "person-list");
  for (const s of data) {
    const row = make("li"), words = make("div"), by = make("p", "quiet", s.byNick || s.by);
    by.append(...handle(s.by, s.byNick), `, ${ago(new Date(s.closed ?? s.updated))}`);
    words.append(link(s.note, to.suggestion(s.id)), by);
    row.append(words, make("span", s.closed ? "quiet" : "", state(s)));
    list.append(row);
  }
  box.replaceChildren(list);
}

export async function openSuggestion(box: HTMLElement, program: Program, n: string, to: Links) {
  const at = `/programs/${program.id}/suggestions/${encodeURIComponent(n)}`;
  const { data: s, error } = await api(at);
  if (error) return box.replaceChildren(make("p", "quiet", error));
  const paths = Object.keys({ ...s.files, ...s.base, ...program.files });
  let toCode = (text: string) => text; // blocks are easier to read as code
  if (!s.closed) await here(Promise.all(paths.map(loadLanguage)));
  if (!s.closed && paths.some(isBlocks)) {
    ({ toCode } = await here(import("../editor/Blocks.tsx")));
    await here(loadLanguage("a.pjs"));
  }

  const by = make("p", "quiet");
  by.append("By ", person(s.by, s.byNick, to.person(s.by)));
  if (s.forkId) by.append(", from ", link("their fork", to.program(s.forkId)));
  by.append(`. ${s.closed ? state(s) : "Sent"} ${ago(new Date(s.closed ?? s.updated))}.`);
  const top = [make("h2", "suggestion-note", s.note), by];
  const problem = make("p");
  problem.role = "alert";
  const report = button(s.reported ? "Reported" : "Report", "btn-second", async () => {
    if (!document.getElementById("you")) return location.assign("/account");
    const { askReport } = await here(import("../comments/parts.tsx"));
    askReport("suggestion", s.byNick || s.by, async (reason, details) => {
      const { error } = await api(at + "/report", { reason, details });
      problem.textContent = error;
      if (!error) { report.disabled = true; report.firstElementChild!.textContent = "Reported"; }
    });
  });
  report.disabled = s.reported;
  const buttons = make("div", "program-do");
  if (s.closed) {
    if (!s.isMine) buttons.append(report);
    return box.replaceChildren(...top, buttons, problem);
  }

  const map = (files: object): Files => new Map(Object.entries(files));
  const base = map(s.base), now = map(program.files), theirs = map(s.files);
  const clash = make("div"), diffs = make("div");

  const answer = async (b: HTMLElement, call: () => ReturnType<typeof api>) => {
    const done = await send(b, call);
    if (!done) return;
    problem.textContent = done.data.updated ? "The program changed. Reload to see the newest code." : done.error;
    if (!done.error) to.done();
  };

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
    const pick = (text: string, keep: "now" | "theirs") => {
      const b = button(text, "", () => {
        for (const other of b.parentElement!.children) { other.classList.toggle("is-selected", other === b); other.ariaPressed = String(other === b); }
        accept.disabled = false;
        show(keep);
      });
      b.ariaPressed = "false";
      return b;
    };
    clash.className = "tabs";
    clash.append(pick("Keep current", "now"), pick("Use suggested", "theirs"));
  }
  box.replaceChildren(...top, buttons, problem, clash, diffs);
  show("theirs");
}

function showDiffs(box: HTMLElement, before: Files, after: Files, views: EditorView[], toCode: (text: string) => string) {
  const changed = [...new Set([...before.keys(), ...after.keys()])].filter(p => before.get(p) !== after.get(p)).sort();
  if (!changed.length) return box.replaceChildren(make("p", "quiet", "The program already has all of this."));
  box.replaceChildren(...changed.map(path => {
    const read = (text?: string) => text && isBlocks(path) ? toCode(text) : text;
    const old = read(before.get(path)), text = read(after.get(path));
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
