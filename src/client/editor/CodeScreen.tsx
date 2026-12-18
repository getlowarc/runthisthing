// File tree, open files, editor and the running program
import type { EditorView } from "@codemirror/view";
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from "react";
import * as icons from "../icons.ts";
import { createRunner } from "../runner.ts";
import { Editor, type States } from "./Editor.tsx";
import "./editor.css";
import { add, isFolder, isIn, mainOf, move, movePath, nameOf, remove, setMain, type Files } from "./files.ts";
import { FileTree } from "./FileTree.tsx";
import { FileIcon, Icon } from "./Icon.tsx";
import { readDraft, useSaving, type Saved } from "./saving.tsx";

type Pane = "files" | "code" | "program";

const small = matchMedia("(max-width: 768px), (max-height: 479px)");
const watchSmall = (change: () => void) => {
  small.addEventListener("change", change);
  return () => small.removeEventListener("change", change);
};

function useShown(what: string) {
  const [shown, setShown] = useState(() => localStorage.getItem("hide " + what) !== "yes");
  useEffect(() => localStorage.setItem("hide " + what, shown ? "no" : "yes"), [shown]);
  return [shown, setShown] as const;
}

export function CodeScreen({ name, start, saved }: { name: string; start: Files; saved?: Saved }) {
  const [draft] = useState(() => saved && readDraft(saved.id));
  const [files, setFiles] = useState<Files>(() => draft ? new Map(Object.entries(draft.files)) : start);
  const still = useRef(saved?.thumb ?? "");
  const [stopped, setStopped] = useState(0); // counts, so stopping again after a save can be saved too
  const saving = useSaving(files, saved, draft, stopped, () => runner.current?.picture() ?? Promise.resolve(still.current));
  const [tabs, setTabs] = useState(() => [mainOf(files)].filter(f => f !== undefined));
  const [active, setActive] = useState<string | undefined>(tabs[0]);
  const [shown, setShown] = useShown("program");
  const [filesShown, setFilesShown] = useShown("files");
  const [pane, setPane] = useState<Pane>("code");
  const phone = useSyncExternalStore(watchSmall, () => small.matches);
  const [sizes, setSizes] = useState({ files: 210, program: 440 });

  const states = useRef<States>(new Map());
  const view = useRef<EditorView>(null);
  const box = useRef<HTMLElement>(null);
  const runner = useRef<ReturnType<typeof createRunner>>(null);
  const runNext = useRef(false);

  useEffect(() => {
    if (!shown) return;
    const r = runner.current = createRunner(box.current!, { pane: true, onStop: url => { still.current = url; setStopped(n => n + 1); } });
    r.load({ name, by: saved?.by, owner: saved?.owner, files, thumb: still.current });
    if (runNext.current) r.run(false);
    runNext.current = false;
    return () => { r.destroy(); runner.current = null; };
  }, [shown]);

  useEffect(() => {
    const r = runner.current;
    r?.load({ name, by: saved?.by, owner: saved?.owner, files, thumb: still.current });
    if (!r?.running) return;
    const timer = setTimeout(() => r.running && r.run(false), 1000);
    return () => clearTimeout(timer);
  }, [files]);

  const run = () => {
    setPane("program");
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

  return (
    <div className="code-screen" data-pane={pane} data-files={filesShown} style={{ "--files": sizes.files + "px", "--program": sizes.program + "px" }}>
      <FileTree files={files} active={active} onOpen={openFile} onAdd={onAdd} onMove={onMove} onDelete={onDelete} onMain={path => setFiles(old => setMain(old, path))} />
      <Split label="Resize files" size={sizes.files} onSize={files => setSizes(s => ({ ...s, files }))} />

      <div className="work">
        <div className="open-files">
          <Toggle what="files" svg={icons.files} shown={phone ? pane === "files" : filesShown} onClick={toggleFiles} />
          <div className="open-list">
            {tabs.map(path => (
              <div key={path} className={"open-file" + (path === active ? " is-active" : "")} title={path} onAuxClick={e => e.button === 1 && closeTab(path)}>
                <button aria-current={path === active || undefined} onClick={() => openFile(path)}><FileIcon path={path} />{nameOf(path)}</button>
                <button aria-label={"Close " + nameOf(path)} onClick={() => closeTab(path)}><Icon svg={icons.x} /></button>
              </div>
            ))}
          </div>
          {saving.button}
          <Toggle what="program" svg={icons.program} shown={phone ? pane === "program" : shown} onClick={toggleProgram} />
        </div>
        {saving.note}
        {active
          ? <Editor path={active} text={files.get(active) ?? ""} states={states.current} view={view} onRun={run} onChange={(path, text) => setFiles(old => new Map(old).set(path, text))} />
          : <p className="quiet none">No file open.</p>}
      </div>

      {shown && <Split label="Resize program" size={sizes.program} flip onSize={program => setSizes(s => ({ ...s, program }))} />}
      {shown && <section ref={box} />}
    </div>
  );
}

const Toggle = ({ what, svg, shown, onClick }: { what: string; svg: string; shown: boolean; onClick: () => void }) => (
  <button className={"btn btn-icon toggle" + (shown ? " is-selected" : "")} aria-pressed={shown} aria-label={"Show " + what} title={(shown ? "Hide " : "Show ") + what} onClick={onClick}>
    <Icon svg={svg} />
  </button>
);

function Split({ label, size, flip, onSize }: { label: string; size: number; flip?: boolean; onSize: (size: number) => void }) {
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
