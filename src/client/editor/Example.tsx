// Code inside an article, next to what it makes. The files are in the lesson's course
import type { EditorView } from "@codemirror/view";
import { lazy, StrictMode, Suspense, useEffect, useRef, useState } from "react";
import { readSettings } from "../../programSettings.ts";
import { api } from "../account/account.ts";
import { Picks } from "../Card.tsx";
import * as icons from "../icons.ts";
import { mount } from "../mount.ts";
import { sure } from "../popup.ts";
import { createRunner } from "../runner.ts";
import { goTo, send } from "../send.ts";
import { Split, TabName, usePhone } from "./CodeScreen.tsx";
import { keyFor, readDraft } from "./draft.ts";
import { Editor, type States } from "./Editor.tsx";
import { isBlocks, isFolder, mainKey, mainOf, sameFiles, type Files } from "./files.ts";
import { FileIcon, Icon } from "./Icon.tsx";

const Blocks = lazy(() => import("./Blocks.tsx"));
const views = ["Editor", "Split", "Run"] as const;
type View = typeof views[number];
type Props = { id: string; name: string; start: Files; first?: string; signedIn: boolean };
const settings = readSettings({});

function Example({ id, name, start, first, signedIn }: Props) {
  const key = "lesson " + id;
  const [files, setFiles] = useState<Files>(() => {
    const draft = readDraft(key); // not if the lesson has changed since
    return draft?.from && sameFiles(new Map(Object.entries(draft.from)), start) ? new Map(Object.entries(draft.files)) : start;
  });
  const changed = !sameFiles(files, start);
  const [picked, setPicked] = useState<View>(() => views.find(v => v.toLowerCase() === first) ?? "Split");
  const phone = usePhone(), view = phone && picked === "Split" ? "Editor" : picked; // no room for both
  const paths = [...files.keys()].filter(p => p !== mainKey && !isFolder(p));
  const [active, setActive] = useState(() => mainOf(start)!);
  const [size, setSize] = useState(360);
  const [round, setRound] = useState(0);
  const [wrong, setWrong] = useState<{ id: string; path?: string }>();
  const states = useRef<States>(new Map()), code = useRef<EditorView>(null);
  const box = useRef<HTMLElement>(null), runner = useRef<ReturnType<typeof createRunner>>(null), still = useRef("");

  const load = () => runner.current?.load({ name, files, thumb: still.current });
  useEffect(() => {
    const r = runner.current = createRunner(box.current!, { pane: true, hover: true, onBlock: (id, path) => setWrong(id ? { id, path } : undefined), onStop: url => { still.current = url; } });
    load();
    return () => { r.destroy(); runner.current = null; };
  }, []);
  useEffect(() => {
    load();
    if (runner.current?.running) runner.current.runSoon();
    try {
      if (changed) localStorage.setItem(keyFor(key), JSON.stringify({ base: 0, files: Object.fromEntries(files), from: Object.fromEntries(start) }));
      else localStorage.removeItem(keyFor(key));
    } catch {}
  }, [files]);

  const run = () => {
    if (view === "Editor") setPicked(phone ? "Run" : "Split");
    runner.current!.run(false);
  };
  const onChange = (path: string, text: string) => setFiles(old => new Map(old).set(path, text));
  const startOver = async () => {
    if (!await sure("Start over? Your changes here go away.", "Start Over")) return;
    states.current.clear();
    setRound(n => n + 1);
    setFiles(start);
  };
  const fork = async (b: Element) => {
    if (!signedIn) return void (await sure("You need to sign in first.", "Sign In", { kind: "btn-main" }) && (location.href = "/account?next=" + encodeURIComponent(location.pathname)));
    await send(b, async () => {
      const thumb = (await runner.current!.picture()).split("base64,")[1];
      const { data, error } = await api("/programs", { name, files: Object.fromEntries(files), thumb });
      return error ? { error } : goTo(`/program/${data.id}/code`);
    });
  };

  return <>
    <div className="example-top">
      <Picks label="View" words={phone ? ["Editor", "Run"] : views} now={view} onPick={setPicked} />
      <button className="btn btn-second" aria-label="Start Over" title="Start Over" disabled={!changed} onClick={startOver}><span><Icon svg={icons.undo} /><span className="word">Start Over</span></span></button>
      <button className="btn btn-second can-load" aria-label="Fork" title="Fork" onClick={e => fork(e.currentTarget)}><span><Icon svg={icons.fork} /><span className="word">Fork</span></span></button>
    </div>
    <div className="code-screen" data-pane={view === "Run" ? "program" : "code"} data-view={view} style={{ "--program": size + "px" }} onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") e.preventDefault(); }}>
      <div className="work">
        {paths.length > 1 && <div className="open-files"><div className="open-list">
          {paths.map(path => <div key={path} className={"open-file" + (path === active ? " is-active" : "")} title={path}>
            <button aria-label={path} aria-current={path === active || undefined} onClick={() => setActive(path)}><FileIcon path={path} /><TabName path={path} /></button>
          </div>)}
        </div></div>}
        {isBlocks(active)
          ? <Suspense fallback={<div className="none">Loading blocks</div>}><Blocks key={active + round} path={active} files={files} wrong={active === wrong?.path ? wrong.id : undefined} onRun={run} onChange={text => onChange(active, text)} /></Suspense>
          : <Editor key={round} path={active} text={files.get(active) ?? ""} states={states.current} view={code} settings={settings} onRun={run} onChange={onChange} />}
      </div>
      <Split label="Resize program" size={size} flip onSize={setSize} />
      <section ref={box} />
    </div>
  </>;
}

export const openExample = (box: HTMLElement, props: Props) => mount(box, <StrictMode><Example {...props} /></StrictMode>);
