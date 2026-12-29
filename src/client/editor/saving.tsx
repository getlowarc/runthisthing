// The Save button. Anything you haven't saved stays in your browser, even if you close the tab
import type { EditorView } from "@codemirror/view";
import { useEffect, useRef, useState } from "react";
import { api, call } from "../account/account.ts";
import { askName, fork } from "../program/manage.ts";
import { picks } from "../page.ts";
import { ask, buttons, sure } from "../popup.ts";
import { tell } from "../tell.ts";
import { again } from "../visit.ts";
import { keyFor, readDraft, type Draft } from "./draft.ts";
import { sameFiles, type Files } from "./files.ts";

export type Saved = {
  id?: string;
  kind?: string; // for a new one, so each kind keeps its own unsaved code
  by?: string;
  owner?: number;
  updated: number;
  thumb?: string;
  files: Files;
  signedIn: boolean;
  canSave: boolean;
  settings?: object;
  paid?: boolean;
  open: (id: string) => void;
  onFiles?: (paths: Iterable<string>) => void;
};
export function useSaving(files: Files, start: Saved | undefined, draft: Draft | undefined, picture: () => Promise<string>, show: (files: Files, edits: typeof import("../program/merge.ts").edits) => void) {
  const theirs = !!start?.id && !start.canSave;
  const [saved, setSaved] = useState<Files | undefined>(() => draft && start && (theirs ? draft.from : draft.base !== start.updated) ? new Map(Object.entries(draft.from ?? {})) : start?.files);
  const [base, setBase] = useState(draft?.base ?? start?.updated ?? 0);
  const [busy, setBusy] = useState(false);
  const key = keyFor(start?.id ?? start?.kind);
  const changed = !!saved && !sameFiles(files, saved);
  const [cooling, setCooling] = useState(false);
  const wanted = useRef(false); // you pressed save again too soon, so it saves once it can

  const now = useRef({ files, saved, base, changed, show, lost: false, over: false }); // over means this page is going away, so stop keeping things
  Object.assign(now.current, { files, saved, base, changed, show });
  const keep = () => {
    const { files, saved, base, over } = now.current;
    const changed = now.current.changed && !over;
    now.current.lost = false;
    if (!changed) return localStorage.removeItem(key);
    const put = (from?: Files) => localStorage.setItem(key, JSON.stringify({ base, files: Object.fromEntries(files), from: from && Object.fromEntries(from) }));
    try { put(start?.id ? saved : undefined); } catch {
      try { if (theirs) throw 0; put(); } catch { now.current.lost = true; } // no room for both
    }
  };

  useEffect(() => {
    if (!start) return;
    const timer = setTimeout(keep, 500);
    return () => clearTimeout(timer);
  }, [files, saved, base]);

  /** Puts your changes into the newest version. Only asks when you both changed the same thing, and gives back nothing if you cancel */
  const combine = async () => {
    const [{ data, error }, { merge, edits }] = await Promise.all([api("/programs/" + start!.id), import("../program/merge.ts")]);
    if (gone.current) return;
    if (error) return void tell(error);
    const newest: Files = new Map(Object.entries<string>(data.files));
    const both = (keep: "now" | "theirs") => merge(now.current.saved!, newest, now.current.files, keep);
    const { clashes } = both("theirs");
    let keep: "now" | "theirs" = "theirs";
    if (clashes.length) {
      const { readyDiffs, showDiffs } = await import("../program/suggestion.ts");
      const toCode = await readyDiffs(clashes), views: EditorView[] = [];
      if (gone.current) return;
      const only = (files: Files): Files => new Map([...files].filter(([path]) => clashes.includes(path)));
      const box = await ask(`<h2>Files You Both Changed</h2><div></div><div class="ask-diffs"></div>${buttons("Save")}`, {
        fill: box => {
          const [row, diffs] = box.querySelectorAll("div"), done = box.querySelector<HTMLButtonElement>("[value=yes]")!;
          const compare = () => {
            for (const v of views.splice(0)) v.destroy();
            const all = both(keep).files;
            showDiffs(diffs!, only(newest), only(all), views, (text, path, some) => toCode(text, path, new Map([...all, ...some])), "This is the same as theirs."); // blocks can import the other files
          };
          done.disabled = true;
          box.querySelector<HTMLElement>("form > .btn-second")!.autofocus = true; // on a pick it looks picked already
          picks(row!, "Files You Both Changed", ["Keep Theirs", "Keep Mine"], undefined, word => {
            keep = word === "Keep Mine" ? "theirs" : "now";
            done.disabled = false;
            compare();
          });
          compare();
        },
      });
      for (const v of views) v.destroy();
      if (!box) return;
    }
    const { files } = both(keep);
    now.current.show(files, edits);
    setSaved(newest);
    setBase(data.updated);
    return { files, base: data.updated as number };
  };

  const save = async () => {
    if (!start) return;
    if (busy || cooling) return void (wanted.current = changed);
    if (!start.signedIn) {
      if (await sure("You need to sign in first.", "Sign In", { kind: "btn-main" })) location.href = "/account?next=" + encodeURIComponent(location.pathname);
      return;
    }
    setBusy(true);
    const thumb = (await picture()).split("base64,")[1];
    const named = start.id ? undefined : await askName("Name Your Program", "", undefined, { canHide: start.paid });
    if (!start.id && !named?.name) return setBusy(false);
    const body = { files: Object.fromEntries(files), thumb };
    const put = (files: Files, base: number) => call(`/programs/${start.id}/files`, { files: Object.fromEntries(files), thumb, base }, "PUT");
    let sent = files, { data, error } = !start.id ? await api("/programs", { ...body, ...named })
      : theirs ? await fork(start.id, { ...body, base: Object.fromEntries(saved!) })
      : await put(files, base);
    const clashed = () => !!error && !!start.id && !theirs && !!data.updated && !gone.current;
    const combined = clashed();
    while (clashed()) { // somebody could save again while this combines
      const both = await combine();
      if (gone.current) return;
      if (!both) return setBusy(false);
      sent = both.files;
      ({ data, error } = await put(sent, both.base));
    }
    if (gone.current) { // you went to another page while it saved, so the copy kept here isn't needed
      const kept = !error && readDraft(start.id ?? start.kind);
      if (kept && sameFiles(new Map(Object.entries(kept.files)), sent)) localStorage.removeItem(key);
      return;
    }
    if (error) {
      setBusy(false);
      return void tell(error);
    }
    tell("");
    tell("", "caution");
    if (!start.id || theirs) {
      now.current.over = true;
      keep();
      return start.open(data.id); // still busy, so a double click can't make two
    }
    if (combined) tell("Combined with a newer save.", "good");
    setBusy(false);
    setSaved(sent); // what got sent, you might have typed more since
    setBase(data.updated);
    setCooling(true);
  };

  useEffect(() => {
    if (!cooling) return;
    const timer = setTimeout(() => setCooling(false), 2000);
    return () => clearTimeout(timer);
  }, [cooling]);
  useEffect(() => {
    if (busy || cooling || !wanted.current) return;
    wanted.current = false;
    if (changed) void latest.current();
  }, [busy, cooling]);

  const gone = useRef(false);
  const latest = useRef(save);
  latest.current = save;
  useEffect(() => {
    if (!start) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "s") return;
      e.preventDefault();
      if (!document.querySelector("dialog:modal")) void latest.current();
    };
    const onLeave = (e: BeforeUnloadEvent) => { keep(); if (now.current.lost) e.preventDefault(); };
    addEventListener("keydown", onKey);
    addEventListener("pagehide", keep);
    addEventListener("beforeunload", onLeave);
    gone.current = false;
    return () => { gone.current = true; keep(); removeEventListener("keydown", onKey); removeEventListener("pagehide", keep); removeEventListener("beforeunload", onLeave); };
  }, []);

  const throwAway = () => {
    now.current.over = true;
    keep();
    again();
  };
  useEffect(() => { // you left with changes here
    if (!start || !draft) return;
    if (sameFiles(files, start.files)) {
      setSaved(start.files);
      return setBase(start.updated);
    }
    tell("Unsaved changes.", "caution", { word: start.id ? "Go Back to the Saved Version" : "Start Over", go: throwAway });
  }, []);

  if (!start) return {};
  return {
    button: (
      <button className={"btn can-load save" + (changed ? " is-changed" : "") + (changed || !start.id ? " btn-main" : " btn-second") + (busy ? " is-loading" : "")} disabled={cooling} title={theirs ? "Fork (Ctrl+S)" : "Save (Ctrl+S)"} onClick={() => save()}>
        <span>{theirs ? "Fork" : cooling && !changed ? "Saved" : "Save"}</span>
      </button>
    ),
  };
}
