// File tree, open files, editor and the running program
import { Transaction } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { readSettings } from "../../programSettings.ts";
import * as icons from "../icons.ts";
import { openMenu, type Item } from "../menu.ts";
import { askName } from "../program/manage.ts";
import { sure } from "../popup.ts";
import { createRunner } from "../runner.ts";
import { readDraft } from "./draft.ts";
import { Editor, type States } from "./Editor.tsx";
import "./editor.css";
import { add, isBlocks, isFolder, isIn, isPage, mainOf, move, movePath, nameError, nameOf, parentOf, remove, setMain, type Files } from "./files.ts";
import { FileTree } from "./FileTree.tsx";
import { FileIcon, Icon } from "./Icon.tsx";
import { useSaving, type Saved } from "./saving.tsx";

declare const addRunner: (where: () => Element | false) => void; // from theme.js
const addTo = (box: HTMLElement | null) => { if (box) addRunner(() => box.isConnected && box); };
const Blocks = lazy(() => import("./Blocks.tsx")); // only downloads once you open one
type Pane = "files" | "code" | "program";

const small = matchMedia("(max-width: 768px), (max-height: 479px)");
const watchSmall = (change: () => void) => {
  small.addEventListener("change", change);
  return () => small.removeEventListener("change", change);
};
export const usePhone = () => useSyncExternalStore(watchSmall, () => small.matches);

function useShown(what: string) {
  const [shown, setShown] = useState(() => localStorage.getItem("hide " + what) !== "yes");
  useEffect(() => localStorage.setItem("hide " + what, shown ? "no" : "yes"), [shown]);
  return [shown, setShown] as const;
}

export function CodeScreen({ name, start, saved }: { name: string; start: Files; saved?: Saved }) {
  const [draft] = useState(() => saved && readDraft(saved.id ?? saved.kind));
  const [files, setFiles] = useState<Files>(() => draft ? new Map(Object.entries(draft.files)) : start);
  const latest = useRef(files);
  latest.current = files;
  const still = useRef(saved?.thumb ?? "");
  const picture = async () => await runner.current?.picture() ?? still.current;
  const saving = useSaving(files, saved, draft, !saved?.banner ? picture : async () => {
    const { drawBanner } = await import("../program/banner.ts");
    return await drawBanner({ name, by: saved.by, owner: saved.owner, files: latest.current }) || picture();
  }, (...both) => onCombine(...both));
  const [tabs, setTabs] = useState(() => {
    const main = mainOf(files);
    return main ? [main] : [];
  });
  const [active, setActive] = useState<string | undefined>(tabs[0]);
  const [shown, setShown] = useShown("program");
  const [filesShown, setFilesShown] = useShown("files");
  const [pane, setPane] = useState<Pane>("code");
  const phone = usePhone();
  const [sizes, setSizes] = useState({ files: 210, program: 440 });

  const states = useRef<States>(new Map());
  const view = useRef<EditorView>(null);
  const box = useRef<HTMLElement>(null);
  const runner = useRef<ReturnType<typeof createRunner>>(null);
  const runNext = useRef(false);
  const [wrong, setWrong] = useState<{ id: string; path?: string }>(); // the block that went wrong
  const [moves, setMoves] = useState(0);

  const [settings, setSettings] = useState(() => readSettings(saved?.settings));
  useEffect(() => {
    const change = (e: Event) => setSettings((e as CustomEvent).detail);
    addEventListener("settings", change);
    return () => removeEventListener("settings", change);
  }, []);
  const load = () => runner.current?.load({ name, by: saved?.by, owner: saved?.owner, files, thumb: still.current, console: settings.console });
  useEffect(load, [settings]);

  useEffect(() => {
    if (!shown) return;
    const r = runner.current = createRunner(box.current!, { pane: true, onBlock: (id, path) => setWrong(id ? { id, path } : undefined), onStop: url => { still.current = url; } });
    load();
    if (runNext.current) r.run(false);
    runNext.current = false;
    return () => { r.destroy(); runner.current = null; };
  }, [shown]);

  useEffect(() => {
    const r = runner.current;
    load();
    if (r?.running && !look && settings.rerun) r.runSoon();
  }, [files]);

  useEffect(() => saved?.onFiles?.(files.keys()), [files]);

  const look = active && /\.(md|svg)$/i.exec(active)?.[1]!.toLowerCase(); // these show up next to the editor
  const run = () => {
    setPane("program");
    if (look) return setShown(true);
    if (runner.current) return runner.current.run(false);
    runNext.current = true;
    setShown(true);
  };

  const openFile = (path: string) => {
    setTabs(old => old.includes(path) ? old : [...old, path]);
    setActive(path);
    setPane("code");
  };
  const toggleFiles = () => phone ? setPane(pane === "files" ? "code" : "files") : setFilesShown(!filesShown);
  const toggleProgram = () => {
    if (!phone) return setShown(!shown);
    setShown(true);
    setPane(pane === "program" ? "code" : "program");
  };
  const keepTabs = (left: string[]) => {
    setTabs(left);
    if (active && !left.includes(active)) setActive(left[Math.min(tabs.indexOf(active), left.length - 1)]);
  };
  const closeTab = (path: string) => keepTabs(tabs.filter(t => t !== path));

  const onAdd = (path: string) => {
    setFiles(old => add(old, path));
    if (isFolder(path)) return;
    openFile(path);
    setTimeout(() => view.current?.focus());
  };
  const onMove = (from: string, to: string) => {
    setFiles(old => move(old, from, to));
    if (active && isBlocks(active) && move(files, from, to).get(movePath(active, from, to)) !== files.get(active)) setMoves(n => n + 1); // its import blocks changed
    setTabs(old => old.map(t => movePath(t, from, to)));
    setActive(old => old && movePath(old, from, to));
    states.current = new Map([...states.current].map(([p, s]) => [movePath(p, from, to), s]));
  };
  const onDelete = (paths: string[]) => {
    const gone = (p: string) => paths.some(path => isIn(p, path));
    setFiles(old => paths.reduce<Files>(remove, old));
    keepTabs(tabs.filter(t => !gone(t)));
    for (const p of [...states.current.keys()]) if (gone(p)) states.current.delete(p);
  };

  /** Somebody else's changes just went in. Your cursor and undo stay */
  const onCombine: Parameters<typeof useSaving>[4] = (both, edits) => {
    for (const [path, state] of states.current) {
      const text = both.get(path);
      if (text === undefined) { states.current.delete(path); continue; }
      const change = { changes: edits(state.doc.toString(), text), annotations: Transaction.addToHistory.of(false) };
      if (path === active) view.current?.dispatch(change);
      else states.current.set(path, state.update(change).state);
    }
    if (active && isBlocks(active) && both.get(active) !== files.get(active)) setMoves(n => n + 1);
    setFiles(both);
    keepTabs(tabs.filter(t => both.has(t)));
  };

  const onFiles = (added: Files) => void import("../program/merge.ts").then(({ edits }) => onCombine(new Map([...latest.current, ...added]), edits));

  const menuFor = (path: string): Item[] => [
    ["Close", () => closeTab(path)],
    ...(tabs.length > 1 ? [["Close Others", () => { setTabs([path]); setActive(path); }]] satisfies Item[] : []),
    ...(isPage(path) && path !== mainOf(files) ? [["Set as Main File", () => setFiles(old => setMain(old, path))]] satisfies Item[] : []),
    ["Rename", async () => {
      const folder = parentOf(path), name = (await askName("Rename " + nameOf(path), nameOf(path), name => nameError(files, folder, name, path)))?.name;
      if (name && folder + name !== path) onMove(path, folder + name);
    }],
    ["Delete", async () => await sure(`Delete ${nameOf(path)}? You can't undo this.`, "Delete") && onDelete([path])],
  ];
  // iPhones don't have a right click, so holding a finger down does it. The browser cancels it if you scroll
  const held = useRef(false), timer = useRef(0);
  const letGo = () => clearTimeout(timer.current);
  const hold = (path: string, x: number, y: number) => {
    letGo();
    held.current = false;
    timer.current = window.setTimeout(() => { held.current = true; openMenu({ x, y }, menuFor(path)); }, 500);
  };
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { // keeps the open one in view, also when there's less room
    const watch = new ResizeObserver(() => list.current?.querySelector(".is-active")?.scrollIntoView({ block: "nearest", inline: "nearest" }));
    watch.observe(list.current!);
    return () => watch.disconnect();
  }, [active, tabs.length]);

  return (
    <div className="code-screen" data-pane={pane} data-files={filesShown} style={{ "--files": sizes.files + "px", "--program": sizes.program + "px" }}>
      <FileTree files={files} active={active} onOpen={openFile} onAdd={onAdd} onFiles={onFiles} onMove={onMove} onDelete={onDelete} onMain={path => setFiles(old => setMain(old, path))} />
      <Split label="Resize files" size={sizes.files} onSize={files => setSizes(s => ({ ...s, files }))} />

      <div className="work">
        <div className="open-files">
          <Toggle what="files" svg={icons.files} shown={phone ? pane === "files" : filesShown} onClick={toggleFiles} />
          <div className="open-list" ref={list}>
            {tabs.map(path => (
              <div
                key={path} className={"open-file" + (path === active ? " is-active" : "")} title={path} onAuxClick={e => e.button === 1 && closeTab(path)}
                onContextMenu={e => {
                  e.preventDefault();
                  const at = e.currentTarget.getBoundingClientRect(); // the keyboard's menu key has no mouse position
                  openMenu(e.button === 2 ? { x: e.clientX, y: e.clientY } : { x: at.left, y: at.bottom }, menuFor(path));
                }}
                onPointerDown={e => e.pointerType === "touch" && hold(path, e.clientX, e.clientY)} onPointerUp={letGo} onPointerCancel={letGo}
                onClickCapture={e => { if (held.current) e.stopPropagation(); held.current = false; }}
              >
                <button aria-label={nameOf(path)} aria-current={path === active || undefined} onClick={() => openFile(path)}>
                  <FileIcon path={path} /><TabName path={path} />
                </button>
                <button aria-label={"Close " + nameOf(path)} onClick={() => closeTab(path)}><Icon svg={icons.x} /></button>
              </div>
            ))}
          </div>
          {saving.button}
          <Toggle what="program" svg={icons.program} shown={phone ? pane === "program" : shown} onClick={toggleProgram} />
        </div>
        {active && isBlocks(active)
          ? <Suspense fallback={<div className="none" ref={addTo}>Loading blocks</div>}><Blocks key={active + "/" + moves} path={active} files={files} wrong={active === wrong?.path ? wrong.id : undefined} onRun={run} onChange={text => setFiles(old => new Map(old).set(active, text))} /></Suspense>
          : active
          ? <Editor id={saved?.id ?? saved?.kind ?? "new"} path={active} text={files.get(active) ?? ""} states={states.current} view={view} settings={settings} onRun={run} onChange={(path, text) => setFiles(old => new Map(old).set(path, text))} />
          : <p className="none">No file open.</p>}
      </div>

      {shown && <Split label="Resize program" size={sizes.program} flip onSize={program => setSizes(s => ({ ...s, program }))} />}
      {shown && <section ref={box} hidden={!!look} />}
      {shown && look === "md" && <Doc files={files} path={active!} onOpen={openFile} />}
      {shown && look === "svg" && <Picture key={active} name={nameOf(active!)} text={files.get(active!) ?? ""} />}
    </div>
  );
}

/** What an .md file looks like, next to the editor */
export function Doc({ files, path, onOpen }: { files: Files; path: string; onOpen?: (path: string) => void }) {
  const [docs, setDocs] = useState<typeof import("../docs.ts")>();
  useEffect(() => void import("../docs.ts").then(setDocs), []);
  const text = useDeferredValue(files.get(path) ?? "");
  const html = useMemo(() => docs?.renderDoc(text, path, docs.listDocs(files.keys()), "#") ?? "", [docs, text, path]);
  const onClick = (e: MouseEvent) => {
    const to = (e.target as Element).closest("a")?.getAttribute("href");
    if (!to?.startsWith("#")) return;
    e.preventDefault();
    const part = document.getElementById(to.slice(1));
    if (part) part.scrollIntoView();
    else onOpen?.(decodeURIComponent(to.slice(1)));
  };
  return <article className="doc preview" tabIndex={0} aria-label={nameOf(path)} onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** As a picture it can't run code or load anything */
function Picture({ name, text }: { name: string; text: string }) {
  const src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(useDeferredValue(text));
  const [bad, setBad] = useState("");
  return <div className="preview picture">{bad === src ? <p>This picture has a mistake in it.</p> : <img src={src} alt={name} onError={() => setBad(src)} />}</div>;
}

/** The ending goes first when there's no room */
export function TabName({ path }: { path: string }) {
  const name = nameOf(path), end = /.(\.[^.]+)$/.exec(name)?.[1] ?? "";
  return <span className="tab-name"><span>{name.slice(0, name.length - end.length)}</span><span>{end}</span></span>;
}

const Toggle = ({ what, svg, shown, onClick }: { what: string; svg: string; shown: boolean; onClick: () => void }) => (
  <button className="btn btn-icon toggle" aria-pressed={shown} aria-label={"Show " + what} title={(shown ? "Hide " : "Show ") + what} onClick={onClick}>
    <Icon svg={svg} />
  </button>
);

export function Split({ label, size, flip, onSize }: { label: string; size: number; flip?: boolean; onSize: (size: number) => void }) {
  const from = useRef<{ x: number; size: number }>(undefined);
  const grow = (start: number, by: number) => onSize(Math.round(Math.max(140, Math.min(start + (flip ? -by : by), innerWidth * .7))));
  const onKey = (e: KeyboardEvent) => {
    const way = { ArrowLeft: -20, ArrowRight: 20 }[e.key];
    if (way) grow(size, way);
  };
  return (
    <div
      className="split" role="separator" tabIndex={0} aria-orientation="vertical" aria-label={label} aria-valuenow={size} onKeyDown={onKey}
      onPointerDown={(e: PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); from.current = { x: e.clientX, size }; }}
      onPointerMove={e => from.current && grow(from.current.size, e.clientX - from.current.x)}
      onLostPointerCapture={() => from.current = undefined}
    />
  );
}
