// The Save button. Anything you haven't saved stays in your browser, even if you close the tab
import { useEffect, useRef, useState } from "react";
import { api, call } from "../account/account.ts";
import { askName, fork } from "../program/manage.ts";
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
export function useSaving(files: Files, start: Saved | undefined, draft: Draft | undefined, picture: () => Promise<string>) {
  const theirs = !!start?.id && !start.canSave;
  const [saved, setSaved] = useState<Files | undefined>(() => theirs && draft?.from ? new Map(Object.entries(draft.from)) : start?.files);
  const [base, setBase] = useState(draft?.base ?? start?.updated ?? 0);
  const [busy, setBusy] = useState(false);
  const key = keyFor(start?.id ?? start?.kind);
  const changed = !!saved && !sameFiles(files, saved);
  const [cooling, setCooling] = useState(false);
  const wanted = useRef(false); // you pressed save again too soon, so it saves once it can

  const now = useRef({ files, base, changed, lost: false, over: false }); // over means this page is going away, so stop keeping things
  Object.assign(now.current, { files, base, changed });
  const keep = () => {
    const { files, base, over } = now.current;
    const changed = now.current.changed && !over;
    now.current.lost = false;
    try {
      if (changed) localStorage.setItem(key, JSON.stringify({ base, files: Object.fromEntries(files), from: theirs ? Object.fromEntries(saved!) : undefined }));
      else localStorage.removeItem(key);
    } catch { now.current.lost = changed; }
  };

  useEffect(() => {
    if (!start) return;
    const timer = setTimeout(keep, 500);
    return () => clearTimeout(timer);
  }, [files, saved, base]);

  const save = async (over = base) => {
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
    const { data, error } = !start.id ? await api("/programs", { ...body, ...named })
      : theirs ? await fork(start.id, { ...body, base: Object.fromEntries(saved!) })
      : await call(`/programs/${start.id}/files`, { ...body, base: over }, "PUT");
    if (gone.current) { // you went to another page while it saved, so the copy kept here isn't needed
      const kept = !error && readDraft(start.id ?? start.kind);
      if (kept && sameFiles(new Map(Object.entries(kept.files)), files)) localStorage.removeItem(key);
      return;
    }
    if (error) {
      setBusy(false);
      if (data.updated) void askNewer(data.updated);
      else tell(error);
      return;
    }
    tell("");
    tell("", "caution");
    if (!start.id || theirs) {
      now.current.over = true;
      keep();
      return start.open(data.id); // still busy, so a double click can't make two
    }
    setBusy(false);
    setSaved(files); // what got sent, you might have typed more since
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
  const askNewer = async (at: number) => {
    if (document.querySelector("dialog:modal")) return;
    let newer = false;
    const box = await ask(`<p>A newer version was saved after you opened this.</p>${buttons("Save Mine", "btn-main", "Cancel", `<button class="btn btn-second" value="yes"><span>Open Newest</span></button>`)}`, {
      fill: box => box.querySelector<HTMLElement>(".btn-second[value]")!.onclick = () => { newer = true; },
    });
    if (box) newer ? throwAway() : void latest.current(at);
  };
  useEffect(() => { // you left with changes here
    if (!start || !draft) return;
    if (!changed) return setBase(start.updated);
    if (!theirs && draft.base !== start.updated) void askNewer(start.updated);
    else tell("Unsaved changes.", "caution", { word: start.id ? "Go Back to the Saved Version" : "Start Over", go: throwAway });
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
