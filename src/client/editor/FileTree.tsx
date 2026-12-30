// The file tree. Works like the one in VS Code
import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import * as icons from "../icons.ts";
import { openMenu, type Item } from "../menu.ts";
import { isFolder, isIn, isPage, list, mainOf, movePath, nameError, nameOf, outermost, parentOf, type Files } from "./files.ts";
import { FileIcon, Icon } from "./Icon.tsx";
import { sure } from "../popup.ts";
import { dropped, readText } from "./addFiles.ts";
import { tell } from "../tell.ts";

type Props = {
  files: Files;
  active?: string;
  onOpen: (path: string) => void;
  onAdd: (path: string) => void;
  onFiles: (added: Files) => void;
  onMove: (from: string, to: string) => void;
  onDelete: (paths: string[]) => void;
  onMain: (path: string) => void;
};
type Edit = { kind: "file" | "folder" | "rename"; folder: string; path?: string };
type Row = { path: string; depth: number } | { edit: Edit; depth: number };

export function FileTree({ files, active, onOpen, onAdd, onFiles, onMove, onDelete, onMain }: Props) {
  const main = mainOf(files);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  // picked is where the keyboard is, and from is where a Shift selection starts
  const [{ picked, from, all }, setSelection] = useState<{ picked?: string; from?: string; all: string[] }>({ all: [] });
  const setPicked = (path?: string) => setSelection({ picked: path, from: path, all: path ? [path] : [] });
  const [box, setBox] = useState<{ left: number; top: number; width: number; height: number }>();
  const boxed = useRef(false);
  const [edit, setEdit] = useState<Edit>();
  const [drop, setDrop] = useState<string>();
  const dragged = useRef<string[]>([]);
  const tree = useRef<HTMLDivElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const latest = useRef(files);
  latest.current = files;

  const expand = (...folders: string[]) => setOpen(old => new Set([...old, ...folders]));
  const close = (folder: string) => setOpen(old => new Set([...old].filter(f => f !== folder)));
  const focus = () => tree.current?.focus();
  const askDelete = async (paths: string[]) => {
    const many = paths.length > 1;
    if (await sure(`Delete ${many ? `these ${paths.length}` : nameOf(paths[0]!)}${paths.some(isFolder) ? ` and everything in ${many ? "them" : "it"}` : ""}? You can't undo this.`, "Delete")) onDelete(paths);
    focus();
  };

  useEffect(() => {
    if (!active) return;
    if (!all.includes(active)) setPicked(active);
    const up: string[] = [];
    for (let f = parentOf(active); f; f = parentOf(f)) up.push(f);
    expand(...up);
  }, [active]);

  useEffect(() => {
    if (picked) document.getElementById("file " + picked)?.scrollIntoView({ block: "nearest" });
  }, [picked]);

  const rows: Row[] = [];
  const walk = (folder: string, depth: number) => {
    if (edit && edit.kind !== "rename" && edit.folder === folder) rows.push({ edit, depth });
    for (const path of list(files, folder)) {
      rows.push(edit?.path === path ? { edit, depth } : { path, depth });
      if (isFolder(path) && open.has(path)) walk(path, depth + 1);
    }
  };
  walk("", 0);
  const paths = rows.flatMap(r => "path" in r ? r.path : []);

  const chosen = paths.filter(p => all.includes(p)); // only what you can see
  const isChosen = (path: string) => chosen.includes(path);
  const withIt = (path: string) => outermost(isChosen(path) ? chosen : [path]);
  const toggle = (path: string) => setSelection({ picked: path, from: path, all: isChosen(path) ? chosen.filter(p => p !== path) : [...chosen, path] });
  const selectTo = (path: string) => {
    const a = Math.max(0, paths.indexOf(from ?? path)), b = paths.indexOf(path);
    setSelection({ picked: path, from: from ?? path, all: paths.slice(Math.min(a, b), Math.max(a, b) + 1) });
  };

  const folderFor = (path = "") => isFolder(path) ? path : parentOf(path);
  const create = (kind: "file" | "folder", near = picked) => {
    const folder = folderFor(near && paths.includes(near) ? near : "");
    if (folder) expand(folder);
    setEdit({ kind, folder });
  };
  const rename = (path: string) => setEdit({ kind: "rename", folder: parentOf(path), path });
  const act = (path: string) => {
    setPicked(path);
    if (!isFolder(path)) onOpen(path);
    else if (open.has(path)) close(path);
    else expand(path);
  };
  const move = (moves: [from: string, to: string][]) => {
    for (const [from, to] of moves) onMove(from, to);
    setOpen(old => new Set([...old].map(f => moves.reduce((f, [from, to]) => movePath(f, from, to), f))));
    const last = moves.at(-1)![1];
    setSelection({ picked: last, from: last, all: moves.map(m => m[1]) });
  };

  /** Puts files from your computer in a folder */
  const addTo = async (folder: string, found: Parameters<typeof readText>[0]) => {
    const { files: read, bad, error } = await readText(found), now = latest.current;
    if (error) return tell(error);
    const added = new Map([...read].map(([path, text]) => [folder + path, text])), old = [...added.keys()].filter(p => now.has(p));
    const wrong = [...added.keys()].filter(p => !now.has(p)).map(p => nameError(now, "", p)).find(e => e);
    if (wrong) return tell(wrong);
    if (old.length && !await sure(`Replace ${old.length > 1 ? `these ${old.length} files` : nameOf(old[0]!)}? You can't undo this.`, "Replace")) return;
    if (added.size) {
      onFiles(added);
      if (folder) expand(folder);
      setSelection({ picked: [...added.keys()][0], from: [...added.keys()][0], all: [...added.keys()] });
    }
    if (bad.length) tell(`${bad.length > 1 ? `${bad.length} files aren't` : `${bad[0]} isn't`} code or text.`);
  };

  const finish = (name?: string) => {
    setEdit(undefined);
    if (!edit || !name) return;
    const path = edit.folder + name;
    if (edit.kind === "file") return onAdd(path);
    if (edit.kind === "folder") {
      onAdd(path + "/");
      return setPicked(path + "/");
    }
    const to = isFolder(edit.path!) ? path + "/" : path;
    if (to !== edit.path) move([[edit.path!, to]]);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.target === tree.current && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
      e.preventDefault();
      return setSelection({ picked, from, all: paths });
    }
    if (e.target !== tree.current || e.ctrlKey || e.metaKey || e.altKey) return;
    const i = picked ? paths.indexOf(picked) : -1;
    const go = (n: number) => {
      const path = paths[Math.max(0, Math.min(paths.length - 1, n))];
      if (path && e.shiftKey) selectTo(path);
      else setPicked(path);
    };
    const isOpen = !!picked && open.has(picked);
    const keys: Record<string, () => void> = {
      ArrowDown: () => go(i + 1),
      ArrowUp: () => go(i - 1),
      Home: () => go(0),
      End: () => go(paths.length - 1),
      ArrowRight: () => {
        if (!picked || !isFolder(picked)) return;
        if (!isOpen) expand(picked);
        else if (list(files, picked).length) go(i + 1);
      },
      ArrowLeft: () => {
        if (!picked) return;
        if (isOpen) close(picked);
        else if (parentOf(picked)) setPicked(parentOf(picked));
      },
      Enter: () => picked && act(picked),
      " ": () => picked && act(picked),
      F2: () => picked && rename(picked),
      Escape: () => setPicked(picked),
      Delete: () => picked && askDelete(withIt(picked)),
    };
    if (!keys[e.key]) return;
    e.preventDefault();
    keys[e.key]!();
  };

  const menuFor = (path: string): Item[] => chosen.length > 1 && isChosen(path) ? [["Delete", () => askDelete(withIt(path))]] : [
    ["New File", () => create("file", path)],
    ["New Folder", () => create("folder", path)],
    ...(isPage(path) && path !== main ? [["Set as Main File", () => onMain(path)]] satisfies Item[] : []),
    ...(path ? [["Rename", () => rename(path)], ["Delete", () => askDelete([path])]] satisfies Item[] : []),
  ];
  const showMenu = (e: MouseEvent<HTMLElement>, path: string) => {
    e.stopPropagation();
    if (path && !isChosen(path)) setPicked(path);
    focus(); // so you're back here when it closes
    if (e.type === "click") return openMenu(e.currentTarget as HTMLButtonElement, menuFor(path));
    e.preventDefault();
    // the keyboard's menu key has no mouse position, so use the row
    const row = document.getElementById("file " + path)?.getBoundingClientRect();
    openMenu(e.button === 2 ? { x: e.clientX, y: e.clientY } : { x: (row?.left ?? 0) + 40, y: row?.bottom ?? 0 }, menuFor(path));
  };

  const canDrop = (to: string) => {
    const moving = dragged.current.filter(f => parentOf(f) !== to), names = new Set(moving.map(f => nameOf(f).toLowerCase()));
    return !!moving.length && names.size === moving.length && moving.every(f => !isIn(to, f) && !nameError(files, to, nameOf(f)));
  };
  const fromOutside = (e: DragEvent) => !dragged.current.length && e.dataTransfer.types.includes("Files");
  const dropOn = (to: string) => ({
    onDragOver: (e: DragEvent) => {
      e.stopPropagation();
      const can = canDrop(to) || fromOutside(e);
      if (can) e.preventDefault();
      setDrop(can ? to : undefined);
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDrop(undefined);
      if (fromOutside(e)) return void dropped(e.dataTransfer).then(found => addTo(to, found), () => tell("Those files wouldn't open."));
      if (!canDrop(to)) return;
      if (to) expand(to);
      move(dragged.current.filter(f => parentOf(f) !== to).map(f => [f, to + nameOf(f) + (isFolder(f) ? "/" : "")]));
    },
  });

  // dragging a name moves it, and dragging anywhere else selects
  const startBox = (e: PointerEvent) => {
    boxed.current = false;
    const t = tree.current!, target = e.target as HTMLElement, rect = t.getBoundingClientRect();
    if (e.button || e.pointerType === "touch" || target.closest("[draggable=true], button, input") || e.clientX > rect.left + t.clientWidth || e.clientY > rect.top + t.clientHeight) return;
    const at = (e: { clientX: number; clientY: number }) => ({ x: e.clientX - rect.left + t.scrollLeft, y: e.clientY - rect.top + t.scrollTop });
    const start = at(e), before = e.ctrlKey || e.metaKey || e.shiftKey ? chosen : [];
    const onPointerMove = (e: globalThis.PointerEvent) => {
      // ponytail: it only scrolls while the mouse is moving
      t.scrollTop += Math.min(0, e.clientY - rect.top) + Math.max(0, e.clientY - rect.bottom);
      const now = at(e), top = Math.max(0, Math.min(start.y, now.y)), bottom = Math.min(t.scrollHeight, Math.max(start.y, now.y)), left = Math.max(0, Math.min(start.x, now.x));
      if (!boxed.current && Math.hypot(now.x - start.x, now.y - start.y) < 5) return;
      boxed.current = true;
      setBox({ left, top, width: Math.min(t.scrollWidth, Math.max(start.x, now.x)) - left, height: bottom - top });
      const inside = paths.filter(p => {
        const row = document.getElementById("file " + p)!;
        return row.offsetTop < bottom && row.offsetTop + row.offsetHeight > top;
      });
      const last = now.y < start.y ? inside[0] : inside.at(-1);
      setSelection({ picked: last, from: last, all: [...before, ...inside] });
    };
    const stop = () => { setBox(undefined); removeEventListener("pointermove", onPointerMove); removeEventListener("pointerup", stop); removeEventListener("pointercancel", stop); };
    addEventListener("pointermove", onPointerMove);
    addEventListener("pointerup", stop);
    addEventListener("pointercancel", stop);
  };

  return (
    <div className="files">
      <div className="files-top">
        <span>Files</span>
        <button className="btn btn-icon" title="New File" aria-label="New File" onClick={() => create("file")}><Icon svg={icons.newFile} /></button>
        <button className="btn btn-icon" title="New Folder" aria-label="New Folder" onClick={() => create("folder")}><Icon svg={icons.newFolder} /></button>
        <button className="btn btn-icon" title="Add Files" aria-label="Add Files" onClick={() => upload.current!.click()}><Icon svg={icons.addFiles} /></button>
        <input
          ref={upload} type="file" multiple hidden aria-label="Files to Add"
          onChange={e => { const found = [...e.target.files!].map(f => [f.name, f] satisfies [string, File]); e.target.value = ""; void addTo(folderFor(picked && paths.includes(picked) ? picked : ""), found); }}
        />
        <button className="btn btn-icon" title="Close All Folders" aria-label="Close All Folders" onClick={() => setOpen(new Set())}><Icon svg={icons.collapse} /></button>
      </div>

      <div
        className={"tree" + (drop === "" ? " is-drop" : "")} ref={tree} role="tree" tabIndex={0} aria-label="Files" aria-multiselectable="true"
        aria-activedescendant={picked && paths.includes(picked) ? "file " + picked : undefined}
        onKeyDown={onKey} onContextMenu={e => showMenu(e, e.button === 2 ? "" : picked ?? "")}
        onClick={e => e.target === tree.current && setPicked(undefined)} onDragLeave={() => setDrop(undefined)} {...dropOn("")}
        onPointerDown={startBox} onClickCapture={e => { if (boxed.current) e.stopPropagation(); boxed.current = false; }}
      >
        {rows.map(row => {
          const pad = { paddingLeft: 8 + row.depth * 12 };
          if ("edit" in row) return (
            <NameInput key="edit" edit={row.edit} files={files} pad={pad} onDone={(name, backToTree) => { finish(name); if (backToTree) focus(); }} />
          );
          const { path } = row;
          const folder = isFolder(path);
          const isOpen = open.has(path);
          const drag = {
            draggable: true, onDragEnd: () => { dragged.current = []; setDrop(undefined); },
            onDragStart: (e: DragEvent) => {
              e.stopPropagation();
              if (!isChosen(path)) setPicked(path);
              dragged.current = withIt(path);
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", dragged.current.join("\n"));
            },
          };
          return (
            <div
              key={path} id={"file " + path} role="treeitem" aria-level={row.depth + 1} aria-selected={isChosen(path)} aria-expanded={folder ? isOpen : undefined}
              className={"file" + (isChosen(path) ? " is-picked" : "") + (drop && isIn(path, drop) ? " is-drop" : "")} style={pad} title={path}
              onClick={e => e.ctrlKey || e.metaKey ? toggle(path) : e.shiftKey ? selectTo(path) : act(path)} onContextMenu={e => showMenu(e, path)}
              {...isChosen(path) ? drag : {}} {...dropOn(folderFor(path))}
            >
              {Array.from({ length: row.depth }, (_, i) => <span key={i} className="guide" style={{ left: 16 + i * 12 }} />)}
              <span className={"arrow" + (isOpen ? " is-open" : "")}>{folder && <Icon svg={icons.chevron} />}</span>
              <span className="file-name" {...drag}><FileIcon path={path} open={isOpen} /><span className="cut">{nameOf(path)}</span></span>
              {path === main && <span className="file-main" role="img" aria-label="Main File" title="Main File"><Icon svg={icons.home} /></span>}
              <button className="file-dots" tabIndex={-1} aria-label={"Options for " + nameOf(path)} onClick={e => showMenu(e, path)}><Icon svg={icons.dots} /></button>
            </div>
          );
        })}
        {!rows.length && <p className="none">No files yet.</p>}
        {box && <div className="select-box" style={box} />}
      </div>
    </div>
  );
}

type InputProps = { edit: Edit; files: Files; pad: { paddingLeft: number }; onDone: (name?: string, backToTree?: boolean) => void };

function NameInput({ edit, files, pad, onDone }: InputProps) {
  const old = edit.path ? nameOf(edit.path) : "";
  const [name, setName] = useState(old);
  const input = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  const error = nameError(files, edit.folder, name, edit.path);
  const wrong = name && error;
  const folder = edit.kind === "folder" || (!!edit.path && isFolder(edit.path));

  useEffect(() => {
    const dot = old.lastIndexOf(".");
    input.current!.focus();
    input.current!.setSelectionRange(0, dot > 0 && !folder ? dot : old.length);
  }, []);

  useEffect(() => { if (tell(wrong)) return () => void tell(""); }, [wrong]);

  const end = (name?: string, backToTree = false) => {
    if (done.current) return;
    done.current = true;
    onDone(name, backToTree);
  };

  return (
    <div className="file is-edit" style={pad}>
      <span className="arrow" />
      <FileIcon path={folder ? "x/" : name || "x"} />
      <input
        ref={input} value={name} aria-label={folder ? "Folder Name" : "File Name"} aria-invalid={!!wrong} spellCheck={false} autoComplete="off"
        onChange={e => setName(e.target.value)}
        onBlur={() => end(error ? undefined : name)}
        onKeyDown={e => {
          e.stopPropagation();
          if (e.key === "Escape") end(undefined, true);
          if (e.key === "Enter" && !error) end(name, edit.kind !== "file");
        }}
      />
    </div>
  );
}
