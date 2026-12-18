// The file tree. Works like the one in VS Code
import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent } from "react";
import * as icons from "../icons.ts";
import { Menu, type Item } from "../Menu.tsx";
import { isFolder, isIn, list, movePath, nameError, nameOf, parentOf, type Files } from "./files.ts";
import { FileIcon, Icon } from "./Icon.tsx";

type Props = {
  files: Files;
  active?: string;
  onOpen: (path: string) => void;
  onAdd: (path: string) => void;
  onMove: (from: string, to: string) => void;
  onDelete: (path: string) => void;
};
type Edit = { kind: "file" | "folder" | "rename"; folder: string; path?: string };
type Row = { path: string; depth: number } | { edit: Edit; depth: number };

export function FileTree({ files, active, onOpen, onAdd, onMove, onDelete }: Props) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [picked, setPicked] = useState<string>();
  const [edit, setEdit] = useState<Edit>();
  const [menu, setMenu] = useState<{ x: number; y: number; path: string }>();
  const [drop, setDrop] = useState<string>();
  const [deleting, setDeleting] = useState<string>();
  const dragged = useRef<string>(undefined);
  const tree = useRef<HTMLDivElement>(null);

  const expand = (...folders: string[]) => setOpen(old => new Set([...old, ...folders]));
  const close = (folder: string) => setOpen(old => new Set([...old].filter(f => f !== folder)));
  const focus = () => tree.current?.focus();

  useEffect(() => {
    if (!active) return;
    setPicked(active);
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
  const move = (from: string, to: string) => {
    onMove(from, to);
    setOpen(old => new Set([...old].map(f => movePath(f, from, to))));
    setPicked(to);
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
    if (to !== edit.path) move(edit.path!, to);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.target !== tree.current || e.ctrlKey || e.metaKey || e.altKey) return;
    const i = picked ? paths.indexOf(picked) : -1;
    const go = (n: number) => setPicked(paths[Math.max(0, Math.min(paths.length - 1, n))]);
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
      Delete: () => picked && setDeleting(picked),
    };
    if (!keys[e.key]) return;
    e.preventDefault();
    keys[e.key]!();
  };

  const showMenu = (e: MouseEvent, path: string) => {
    e.preventDefault();
    e.stopPropagation();
    // the keyboard's menu key has no mouse position, so use the row
    const row = document.getElementById("file " + path)?.getBoundingClientRect();
    const mouse = e.button === 2 || e.type === "click";
    if (path) setPicked(path);
    setMenu({ x: mouse ? e.clientX : (row?.left ?? 0) + 40, y: mouse ? e.clientY : row?.bottom ?? 0, path });
  };

  const canDrop = (to: string) => {
    const from = dragged.current;
    return from !== undefined && !isIn(to, from) && parentOf(from) !== to && !nameError(files, to, nameOf(from));
  };
  const dropOn = (to: string) => ({
    onDragOver: (e: DragEvent) => {
      e.stopPropagation();
      if (canDrop(to)) e.preventDefault();
      setDrop(canDrop(to) ? to : undefined);
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDrop(undefined);
      if (!canDrop(to)) return;
      const from = dragged.current!;
      if (to) expand(to);
      move(from, to + nameOf(from) + (isFolder(from) ? "/" : ""));
    },
  });

  return (
    <div className="files">
      <div className="files-top">
        <span>Files</span>
        <button className="btn btn-icon" title="New file" aria-label="New file" onClick={() => create("file")}><Icon svg={icons.newFile} /></button>
        <button className="btn btn-icon" title="New folder" aria-label="New folder" onClick={() => create("folder")}><Icon svg={icons.newFolder} /></button>
        <button className="btn btn-icon" title="Close all folders" aria-label="Close all folders" onClick={() => setOpen(new Set())}><Icon svg={icons.collapse} /></button>
      </div>

      <div
        className={"tree" + (drop === "" ? " is-drop" : "")} ref={tree} role="tree" tabIndex={0} aria-label="Files"
        aria-activedescendant={picked && paths.includes(picked) ? "file " + picked : undefined}
        onKeyDown={onKey} onContextMenu={e => showMenu(e, e.button === 2 ? "" : picked ?? "")}
        onClick={e => e.target === tree.current && setPicked(undefined)} onDragLeave={() => setDrop(undefined)} {...dropOn("")}
      >
        {rows.map(row => {
          const pad = { paddingLeft: 8 + row.depth * 12 };
          if ("edit" in row) return (
            <NameInput key="edit" edit={row.edit} files={files} pad={pad} onDone={(name, backToTree) => { finish(name); if (backToTree) focus(); }} />
          );
          const { path } = row;
          const folder = isFolder(path);
          const isOpen = open.has(path);
          return (
            <div
              key={path} id={"file " + path} role="treeitem" aria-level={row.depth + 1} aria-selected={path === picked} aria-expanded={folder ? isOpen : undefined}
              className={"file" + (path === picked ? " is-picked" : "") + (drop && isIn(path, drop) ? " is-drop" : "")} style={pad} title={path}
              onClick={() => act(path)} onContextMenu={e => showMenu(e, path)}
              draggable onDragStart={e => { dragged.current = path; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", path); }}
              onDragEnd={() => { dragged.current = undefined; setDrop(undefined); }} {...dropOn(folderFor(path))}
            >
              {Array.from({ length: row.depth }, (_, i) => <span key={i} className="guide" style={{ left: 16 + i * 12 }} />)}
              <span className={"arrow" + (isOpen ? " is-open" : "")}>{folder && <Icon svg={icons.chevron} />}</span>
              <FileIcon path={path} open={isOpen} />
              <span className="cut">{nameOf(path)}</span>
              <button className="file-dots" tabIndex={-1} aria-label={"Options for " + nameOf(path)} onClick={e => showMenu(e, path)}><Icon svg={icons.dots} /></button>
            </div>
          );
        })}
        {!rows.length && <p className="quiet">No files yet.</p>}
      </div>

      {menu && (
        <Menu x={menu.x} y={menu.y} onClose={() => { setMenu(undefined); focus(); }} items={[
          ["New file", () => create("file", menu.path)],
          ["New folder", () => create("folder", menu.path)],
          ...(menu.path ? [["Rename", () => rename(menu.path)], ["Delete", () => setDeleting(menu.path)]] satisfies Item[] : []),
        ]} />
      )}

      {deleting && (
        <dialog className="ask" ref={d => { if (d && !d.open) d.showModal(); }} aria-labelledby="ask" onClose={() => { setDeleting(undefined); focus(); }}>
          <p id="ask">Delete {nameOf(deleting)}{isFolder(deleting) && " and everything in it"}? You can't undo this.</p>
          <form method="dialog">
            <button className="btn btn-second"><span>Cancel</span></button>
            <button className="btn btn-danger" onClick={() => onDelete(deleting)}><span>Delete</span></button>
          </form>
        </dialog>
      )}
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
  const folder = edit.kind === "folder" || (!!edit.path && isFolder(edit.path));

  useEffect(() => {
    const dot = old.lastIndexOf(".");
    input.current!.focus();
    input.current!.setSelectionRange(0, dot > 0 && !folder ? dot : old.length);
  }, []);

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
        ref={input} value={name} aria-label={folder ? "Folder name" : "File name"} aria-invalid={!!(name && error)} spellCheck={false} autoComplete="off"
        onChange={e => setName(e.target.value)}
        onBlur={() => end(error ? undefined : name)}
        onKeyDown={e => {
          e.stopPropagation();
          if (e.key === "Escape") end(undefined, true);
          if (e.key === "Enter" && !error) end(name, edit.kind !== "file");
        }}
      />
      {name && error && <p className="file-error" role="alert">{error}</p>}
    </div>
  );
}
