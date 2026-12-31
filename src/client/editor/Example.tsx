// Code inside an article, next to what it makes. The files are in the lesson's course
import type { EditorView } from "@codemirror/view";
import { lazy, StrictMode, Suspense, useEffect, useRef, useState } from "react";
import { allDone, check, watch, type Goal, type Report } from "../../goals.ts";
import { readSettings } from "../../programSettings.ts";
import { api } from "../account/account.ts";
import { Picks } from "../Card.tsx";
import * as icons from "../icons.ts";
import { mount } from "../mount.ts";
import { sure } from "../popup.ts";
import { createRunner } from "../runner.ts";
import { goTo, send } from "../send.ts";
import { Doc, Split, TabName, usePhone } from "./CodeScreen.tsx";
import { keyFor, readDraft } from "./draft.ts";
import { Editor, type States } from "./Editor.tsx";
import { isBlocks, isFolder, mainKey, mainOf, sameFiles, type Files } from "./files.ts";
import { FileIcon, Icon } from "./Icon.tsx";

const Blocks = lazy(() => import("./Blocks.tsx"));
const views = ["Editor", "Split", "Run", "Docs"] as const;
type View = typeof views[number];
type Props = { id: string; name: string; start: Files; first?: string; signedIn: boolean; goals?: Goal[]; onDone?: () => void };
const settings = readSettings({});

function Example({ id, name, start, first, signedIn, goals, onDone }: Props) {
  const key = "lesson " + id;
  const docs = goals && start.has("README.md") ? "README.md" : undefined; // a project's instructions
  const [files, setFiles] = useState<Files>(() => {
    const draft = readDraft(key); // not if the lesson has changed since
    return draft?.from && sameFiles(new Map(Object.entries(draft.from)), start) ? new Map(Object.entries(draft.files)) : start;
  });
  const changed = !sameFiles(files, start);
  const [picked, setPicked] = useState<View>(() => views.find(v => v.toLowerCase() === first) ?? "Split");
  const phone = usePhone(), view = phone && picked === "Split" ? "Editor" : picked; // no room for both
  const paths = [...files.keys()].filter(p => p !== mainKey && !isFolder(p) && p !== docs);
  const [active, setActive] = useState(() => mainOf(start)!);
  const [size, setSize] = useState(360);
  const [round, setRound] = useState(0);
  const [wrong, setWrong] = useState<{ id: string; path?: string }>();
  const states = useRef<States>(new Map()), code = useRef<EditorView>(null);
  const box = useRef<HTMLElement>(null), runner = useRef<ReturnType<typeof createRunner>>(null), still = useRef("");

  const load = () => runner.current?.load({ name, files: goals ? watch(files, goals) : files, thumb: still.current });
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

  const latest = useRef(files);
  latest.current = files;
  const [met, setMet] = useState<boolean[]>([]);
  useEffect(() => {
    if (!goals) return;
    let from: MessageEventSource | null, ran = start, said: string[] = [], did: Report | undefined, was: boolean[] = [];
    const onMessage = ({ source, data }: MessageEvent) => {
      if (![...box.current!.querySelectorAll("iframe")].some(f => f.contentWindow === source)) return;
      if (from !== source) { from = source; ran = latest.current; said = []; did = undefined; was = []; } // it started again
      if (data?.type === "log") said = [...said, String(data.text)].slice(-1000);
      else if (data?.type === "did" && Array.isArray(data.calls) && Array.isArray(data.tried)) did = data;
      else if (data?.type !== "size") return;
      const now = check(goals, ran, said, did).map((done, i) => done || !!was[i]); // some only happen for a moment, like after a click
      was = now;
      setMet(now);
      if (allDone(goals, now)) onDone?.();
    };
    addEventListener("message", onMessage);
    return () => removeEventListener("message", onMessage);
  }, []);

  const run = () => {
    if (view === "Editor" || view === "Docs") setPicked(phone ? "Run" : "Split");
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
      return error ? { error } : goTo(`/program/${data.id}`);
    });
  };

  return <>
    {goals && <ul className="goals" aria-label="Goals">{goals.map(([words, , , extra], i) => <li key={words} className={met[i] ? "is-done" : ""}><Icon svg={met[i] ? icons.circleCheck : icons.circle} /><span>{words}{extra && <span className="quiet"> (optional)</span>}</span>{met[i] && <span className="unseen">, done</span>}</li>)}</ul>}
    {goals && <p className="goals-end" role="status">{allDone(goals, met) && <>{onDone ? "You finished it!" : "You got it!"}{onDone && !signedIn && <> <a href="/account">Sign in</a> to save your progress.</>}</>}</p>}
    <div className="example-top">
      <Picks label="View" words={views.filter(v => v === "Docs" ? docs : v !== "Split" || !phone)} now={view} onPick={setPicked} />
      <button className="btn btn-second" aria-label="Start Over" title="Start Over" disabled={!changed} onClick={startOver}><span><Icon svg={icons.undo} /><span className="word">Start Over</span></span></button>
      <button className="btn btn-second can-load" aria-label="Fork" title="Fork" onClick={e => fork(e.currentTarget)}><span><Icon svg={icons.fork} /><span className="word">Fork</span></span></button>
    </div>
    <div className="code-screen" data-pane={view === "Run" || view === "Docs" ? "program" : "code"} data-view={view} style={{ "--program": size + "px" }} onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") e.preventDefault(); }}>
      <div className="work">
        {paths.length > 1 && <div className="open-files"><div className="open-list">
          {paths.map(path => <div key={path} className={"open-file" + (path === active ? " is-active" : "")} title={path}>
            <button aria-label={path} aria-current={path === active || undefined} onClick={() => setActive(path)}><FileIcon path={path} /><TabName path={path} /></button>
          </div>)}
        </div></div>}
        {isBlocks(active)
          ? <Suspense fallback={<div className="none">Loading blocks</div>}><Blocks key={active + round} path={active} files={files} wrong={active === wrong?.path ? wrong.id : undefined} onRun={run} onChange={text => onChange(active, text)} /></Suspense>
          : <Editor key={round} id={key} path={active} text={files.get(active) ?? ""} states={states.current} view={code} settings={settings} onRun={run} onChange={onChange} />}
      </div>
      <Split label="Resize program" size={size} flip onSize={setSize} />
      <section ref={box} />
      {docs && view === "Docs" && <Doc files={files} path={docs} />}
    </div>
  </>;
}

export const openExample = (box: HTMLElement, props: Props) => mount(box, <StrictMode><Example {...props} /></StrictMode>);
