// Checkpoints, and what the program was before its last save: the list, and going back to one
import { api } from "../account/account.ts";
import { ago } from "../ago.ts";
import type { EditorView } from "@codemirror/view";
import { readDraft } from "../editor/draft.ts";
import type { Files } from "../editor/files.ts";
import { onLeave } from "../visit.ts";
import { button, handle, link, make, person } from "./parts.ts";
import { sure } from "../popup.ts";
import { send } from "../send.ts";
import { tell } from "../tell.ts";
import { moved, readyDiffs, showDiffs } from "./suggestion.ts";

type Program = { id: string; updated: number; files: Record<string, string> };
type Links = { version: (n: number) => string; person: (name: string) => string; list: () => void; code: () => void };

export async function listVersions(box: HTMLElement, id: string, to: Links) {
  const { data, error } = await api(`/programs/${id}/versions`);
  if (error) return void tell(error);
  const list = make("ul", "person-list"), top = make("div", "invited"), saved = data.versions.filter((v: any) => v.checkpoint).length;
  const add = button("Save Checkpoint", "btn-main", async () => {
    if (readDraft(id)) return void tell("Save your changes first.", "caution");
    if (await send(add, () => api(`/programs/${id}/versions`, {}))) await listVersions(box, id, to);
  });
  if (data.most) top.append(add, make("span", "quiet", `${saved} of ${data.most}`));
  for (const v of data.versions) {
    const row = make("li"), words = make("div"), by = make("p", "quiet", v.byNick || v.by || "Deleted account"), at = new Date(v.created);
    if (v.by) by.append(...handle(v.by, v.byNick));
    words.append(Object.assign(link(ago(at), to.version(v.id)), { title: at.toLocaleString() }), by);
    row.append(words, make("span", v.checkpoint ? "" : "quiet", v.checkpoint ? "Checkpoint" : "Last Version"));
    list.append(row);
  }
  box.replaceChildren(top, data.versions.length ? list : make("p", "none", "No versions yet."));
}

export async function openVersion(box: HTMLElement, program: Program, n: string, to: Links) {
  const at = `/programs/${program.id}/versions/${encodeURIComponent(n)}`;
  const { data: v, error } = await api(at);
  if (error) return void tell(error);
  const toCode = await readyDiffs(Object.keys({ ...v.files, ...program.files }));

  const by = make("p", "quiet"), buttons = make("div", "program-do"), diffs = make("div");
  if (v.by) by.append("By ", person(v.by, v.byNick, to.person(v.by)));
  const restore = button("Restore", "btn-main", async () => {
    if (readDraft(program.id)) return void tell("Save your changes first.", "caution");
    if (await sure("Go back to this version?", "Restore", { kind: "btn-main" }) && await send(restore, async () => moved(await api(`/programs/${program.id}/files`, { base: program.updated, files: v.files }, "PUT")))) to.code();
  });
  const remove = button("Delete", "btn-second", async () => {
    if (await sure("Delete this version? You can't undo this.", "Delete", { save: async () => (await api(at, undefined, "DELETE")).error })) to.list();
  });
  buttons.append(restore);
  if (v.canDelete) buttons.append(remove);

  const views: EditorView[] = [], map = (files: object): Files => new Map(Object.entries(files));
  onLeave(() => views.forEach(v => v.destroy()));
  box.replaceChildren(make("h2", "suggestion-note", (v.checkpoint ? "Checkpoint, " : "Last version, ") + new Date(v.created).toLocaleString()), by, buttons, diffs);
  showDiffs(diffs, map(program.files), map(v.files), views, toCode, "This is the same as the program now.");
}
