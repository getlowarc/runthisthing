// The program window: play, stop, console and fullscreen. Used by the Run and Code screens, and the tab fullscreen opens
import { api } from "./account/account.ts";
import { addressOf } from "../address.ts";
import { build } from "./editor/build.ts";
import { isFolder, mainKey, mainOf, type Files } from "./editor/files.ts";
import * as icons from "./icons.ts";
import { button } from "./program/parts.ts";
import { send } from "./send.ts";
import { tell } from "./tell.ts";

export type Program = {
  name: string;
  by?: string;
  owner?: number; // when they joined, to tell them from whoever has the username next
  files: Files;
  size?: [number, number]; // canvas size from last time, so the window doesn't jump
  thumb?: string;
  console?: boolean; // opens when it starts
};

const signs: Record<string, string> = { error: icons.circleX, warn: icons.warning, info: icons.info };

declare global { interface Window { playing?: Record<string, () => Program> } }

type Options = { banner?: boolean; pane?: boolean; hover?: boolean; onStop?: (picture: string) => void; onBlock?: (id?: string, path?: string) => void }; // hover is for pages with a lot of these, so they only get ready once you point at one. onBlock gets the block that went wrong

// on your own computer, npm run dev runs them too
const domain = location.hostname === "localhost" ? "localhost:5173" : "runthisthing.dev";

// programs can't send their own window to another site either. That part has to come from our page
const frames = document.createElement("meta");
frames.httpEquiv = "Content-Security-Policy";
frames.content = "frame-src blob: *." + domain;

/** Asks moderators to let programs load from a site */
function requestButton(url: string) {
  const b = button("Request", "btn-second", async () => {
    if (!await send(b, () => api("/sites", { url }))) return;
    b.disabled = true;
    b.firstElementChild!.textContent = "Requested";
  });
  return b;
}

export function createRunner(root: HTMLElement, { banner = false, pane = false, hover = false, onStop, onBlock }: Options = {}) {
  if (!frames.isConnected) document.head.append(frames);
  root.className = "runner" + (pane ? " is-pane" : "");
  root.ariaLabel = "Program window";
  root.innerHTML = `
    <div class="stage">
      <div class="screen">
        <div class="cover"><img alt="" hidden><button class="btn btn-main can-load" aria-label="Run">${icons.play}</button></div>
      </div>
    </div>
    <div class="run-bar">
      <button class="btn" aria-label="Stop" disabled><span>${icons.stop}<span class="word">Stop</span></span></button>
      <button class="btn" aria-label="Restart" disabled><span>${icons.restart}<span class="word">Restart</span></span></button>
      <span class="gap"></span>
      <button class="btn" title="Console" aria-expanded="false"><span>${icons.terminal}<span class="word">Console</span><span class="badge is-bad" hidden></span></span></button>
      <button class="btn btn-icon" aria-label="Fullscreen" title="Fullscreen">${icons.maximize}</button>
    </div>
    <div class="console" hidden>
      <div class="console-top"><span>Console</span><button class="btn"><span>Clear</span></button></div>
      <div class="console-lines" role="log" tabindex="0" aria-label="Console messages"><form class="console-ask" hidden><label><span></span><input autocomplete="off" autocapitalize="off" spellcheck="false"></label></form></div>
    </div>`;

  const get = <T extends HTMLElement>(css: string) => root.querySelector<T>(css)!;
  const stage = get(".stage"), screen = get(".screen"), cover = get(".cover"), badge = get(".badge");
  let said = false; // something is wrong with running it
  const panel = get(".console"), lines = get(".console-lines"), thumb = get<HTMLImageElement>("img");
  const play = get<HTMLButtonElement>(".cover .btn"), clearButton = get(".console-top .btn"), askForm = get<HTMLFormElement>(".console-ask"), answer = get<HTMLInputElement>(".console-ask input");
  type B = HTMLButtonElement;
  const [stopButton, restartButton, consoleButton, fullButton] = [...root.querySelectorAll<B>(".run-bar .btn")] as [B, B, B, B];

  let program: Program = { name: "", files: new Map() };
  let names = new Map<string, string>();
  let frame: HTMLIFrameElement | undefined;
  let next: HTMLIFrameElement | undefined; // starting up, swapped in once it's ready
  let waiting: HTMLIFrameElement | undefined; // hasn't said it's ready yet
  let early: { frame: HTMLIFrameElement; main: string; is?: "ready" | "plain" | "asked" | "held"; size?: [unknown, unknown] } | undefined; // getting its language ready before you press Run
  let earlySize: [unknown, unknown] | undefined, soonEarly: ReturnType<typeof setTimeout> | undefined;
  const saving = !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData; // someone's low on data
  let eager = !hover && !saving, tired = false;
  let wantsFocus = false;
  let ranBefore = false, stuck: ReturnType<typeof setTimeout> | undefined, soon: typeof stuck;
  let errors = 0;

  const setErrors = (n: number) => {
    errors = n;
    badge.hidden = !n;
    badge.textContent = n > 99 ? "99+" : `${n}`;
    badge.ariaLabel = `${n} errors`;
  };
  let coming: HTMLElement[] = [], drawing = 0; // console lines that show up in the next frame
  const sites = new Set<string | undefined>(); // ones with a Request button
  const clear = () => { coming = []; lines.replaceChildren(askForm); sites.clear(); setErrors(0); };

  // all at once, because finding out where it's scrolled to is slow
  const drawLines = () => {
    drawing = 0;
    const atEnd = lines.scrollHeight - lines.scrollTop - lines.clientHeight < 10;
    askForm.before(...coming);
    coming = [];
    while (lines.children.length > 201) lines.firstChild!.remove();
    if (atEnd) lines.scrollTop = lines.scrollHeight;
  };
  const addLine = (kind: string, text: string) => {
    const p = document.createElement("p");
    p.className = `is-${kind}`;
    p.innerHTML = signs[kind] ?? "";
    p.append(text);
    coming.push(p);
    if (coming.length > 200) coming.shift();
    drawing ||= requestAnimationFrame(drawLines);
    if (kind === "error") setErrors(errors + 1);
    return p;
  };

  // phones and tablets shrink a canvas so all of it fits, and so does the Code screen. The Run screen scrolls on computers
  const touch = matchMedia("(max-width: 640px), (max-height: 479px), (pointer: coarse)");
  const sideways = matchMedia("(max-height: 479px)");
  const fit = () => {
    const on = frame && cover.hidden;
    const w = on ? parseFloat(frame!.style.width) : program.size?.[0];
    const h = on ? frame!.offsetHeight : program.size?.[1];
    const wide = pane ? stage.clientWidth : root.parentElement!.clientWidth - 2;
    const room = pane ? stage.clientHeight : parseFloat(getComputedStyle(stage).maxHeight);
    const scale = w && h && (pane || touch.matches) ? Math.min(1, wide / w, room / h) : 1;
    screen.style.cssText = w && h ? `width: ${w * scale}px; height: ${h * scale}px` : "";
    if (frame) frame.style.scale = `${scale}`;
  };

  type Picture = { url: string; card: string }; // the whole window, and the one for cards
  let gotPicture: ((p: Picture) => void) | undefined;
  let asking: Promise<Picture> | undefined;
  /** What the program looks like right now, or when it stopped */
  const picture = () => {
    if (!frame) return Promise.resolve({ url: "", card: program.thumb ?? "" });
    return asking ??= new Promise<Picture>(done => {
      gotPicture = done;
      frame!.contentWindow!.postMessage({ type: "picture" }, "*");
      setTimeout(done, 800, { url: "", card: "" }); // it might be stuck in a loop
    }).finally(() => asking = undefined);
  };
  const showThumb = () => {
    thumb.hidden = !program.thumb;
    if (program.thumb) thumb.src = program.thumb;
  };

  const openConsole = (on: boolean) => {
    panel.hidden = !on;
    consoleButton.ariaExpanded = `${on}`;
    lines.scrollTop = lines.scrollHeight;
    fit();
  };
  const quiet = () => { askForm.hidden = true; root.classList.remove("is-text"); };

  const stop = () => {
    clearTimeout(stuck);
    clearTimeout(soon);
    quiet();
    play.disabled = false;
    play.classList.remove("is-loading");
    frame?.remove();
    next?.remove();
    frame = next = waiting = undefined;
    cover.hidden = false;
    stopButton.disabled = restartButton.disabled = true;
    fit();
  };

  /** Parents and schools can block runthisthing.dev and not us, so it has to say that or Run just looks broken */
  const noAnswer = async (from: HTMLIFrameElement) => {
    if (waiting !== from) return;
    const online = await fetch("/icon.svg", { method: "HEAD", cache: "no-store" }).then(r => r.ok, () => false);
    if (waiting !== from) return;
    stop();
    said = tell(online ? `It looks like ${domain} is blocked on this device or network. Programs need it to run. Ask whoever manages it to allow ${domain} and *.${domain}.` : "Can't connect. Check your internet.");
  };

  const open = () => {
    const f = document.createElement("iframe");
    f.className = "is-next";
    f.setAttribute("sandbox", "allow-scripts allow-same-origin allow-pointer-lock"); // the same as itself, not us. Saving things needs it
    f.title = program.name;
    if (banner) f.name = "banner"; // spy.js looks for it
    f.src = address();
    screen.append(f);
    return f;
  };
  const address = () => addressOf(program.name, program.by, domain) + "?start";
  const isReady = () => early && early.frame.src === new URL(address()).href && early.main === mainOf(program.files);
  const drop = () => { early?.frame.remove(); early = undefined; };
  const getReady = () => {
    clearTimeout(soonEarly);
    soonEarly = undefined;
    if (!isReady()) drop();
    const main = mainOf(program.files);
    if (!main || early || tired) return;
    const made = early = { frame: open(), main };
    // an endless loop from before is still going, and it can't end while this is open
    setTimeout(() => { if (early === made && !early.is) { drop(); tired = true; } }, 5000);
  };
  // not right away, so the page you're on loads first. Two languages at once is a lot of memory, so not while something runs
  const getReadySoon = () => { if (eager && !frame && !next) soonEarly ??= setTimeout(getReady, 300); };

  const filesOf = () => [...program.files].filter(([path]) => !isFolder(path) && path !== mainKey);
  /** Answers a window that said it's ready */
  const give = (to: HTMLIFrameElement, plain = false, early = false) => {
    const base = addressOf(program.name, program.by, domain), { html, names: inside } = plain ? build(program.files) : {};
    names = inside ?? new Map([[base, "index.html"], ...[...program.files.keys()].map(path => [base + path.split("/").map(encodeURIComponent).join("/"), path] as const)]);
    to.contentWindow!.postMessage({ html, main: mainOf(program.files), owner: program.owner, files: filesOf(), early }, new URL(base).origin);
  };
  /** Starts one that already has its language */
  const go = (to: HTMLIFrameElement) => {
    const base = addressOf(program.name, program.by, domain);
    names = new Map([...program.files.keys()].map(path => [base + path.split("/").map(encodeURIComponent).join("/"), path] as const));
    to.contentWindow!.postMessage({ type: "go", files: filesOf() }, new URL(base).origin);
  };

  const answered = () => {
    clearTimeout(stuck);
    waiting = undefined;
    ranBefore = true;
  };

  const run = (focus = true, waited = false) => {
    clearTimeout(soon);
    clear();
    onBlock?.();
    if (said) said = tell("");
    if (!mainOf(program.files)) {
      stop();
      said = tell("There's no main file." + (pane ? " You can set one from an HTML, PJS, p5.js, Python, SQL, Lua, Ruby, C, C++, C#, GLSL or blocks file's menu." : ""));
      return;
    }
    if (program.console && !frame && !next) openConsole(true);
    next?.remove();
    if (!isReady()) drop();
    const had = early, now = waiting = next = had?.frame ?? open();
    early = undefined;
    earlySize = had?.size;
    eager = !saving;
    tired = false;
    clearTimeout(soonEarly);
    soonEarly = undefined;
    fetch(now.src, { method: "HEAD", mode: "no-cors", credentials: "omit" }).catch(() => setTimeout(noAnswer, 1000, now));
    if (had) setTimeout(noAnswer, 5000, now);
    else now.onload = () => setTimeout(noAnswer, 5000, now); // something loaded, but it wasn't ours. Ours takes 3 seconds at most
    wantsFocus = focus;
    // browsers put everything from one address in the same process, so after an endless loop nothing else from it can
    // start. Chrome ends that process 10 seconds after its last frame is gone
    clearTimeout(stuck);
    if (!waited) stuck = setTimeout(() => {
      stop();
      addLine("warn", "This is taking a while. Trying again in 10 seconds.");
      play.disabled = true;
      play.classList.add("is-loading");
      stopButton.disabled = false;
      drop();
      stuck = setTimeout(() => { stop(); run(focus, true); }, 10500);
    }, ranBefore ? 4000 : 8000); // the first one has more to download
    if (had?.is === "held") go(now);
    else if (had?.is && had.is !== "asked") {
      answered(); // it said it was ready before you pressed Run, and it only says it once
      give(now, had.is === "plain");
    }
    stopButton.disabled = restartButton.disabled = false;
    // C# takes the longest to restart, and it loads in a worker, so getting the next one ready doesn't slow this one down.
    // Phones don't have the memory for two
    if (eager && /\.cs$/i.test(mainOf(program.files)!) && !matchMedia("(pointer: coarse)").matches) soonEarly = setTimeout(getReady, 3000);
    if (sideways.matches && !pane) root.scrollIntoView({ block: "start" });
  };

  // no size means it's a normal page, so it fills the room. So does a canvas that's already exactly that big
  const resize = (w: unknown, h: unknown) => {
    if (next) {
      quiet();
      frame?.remove();
      frame = next;
      next = undefined;
      frame.className = "";
      if (wantsFocus) frame.focus();
    }
    if (!frame) return;
    const was = { width: frame.offsetWidth, height: frame.offsetHeight };
    for (const [side, n] of [["width", w], ["height", h]] as const) {
      if (typeof n !== "number" || !(n >= 0)) frame.style[side] = "";
      else if (frame.style[side] || n !== was[side]) frame.style[side] = Math.min(n, 10000) + "px";
    }
    program.size = frame.style.width ? [frame.offsetWidth, frame.offsetHeight] : undefined;
    cover.hidden = true;
    fit();
  };

  const onMessage = (e: MessageEvent) => {
    const { type, text, file, line, block, w, h, url, card = url, plain, on } = e.data ?? {};
    if (type === "picture" && e.source && e.source === frame?.contentWindow) return gotPicture?.([url, card].every(u => /^data:image\/jpeg;base64,[\w+/]+=*$/.test(u)) ? { url, card } : { url: "", card: "" });
    if (early && e.source && e.source === early.frame.contentWindow) {
      if (type === "size") early.size = [w, h];
      if (type === "held") early.is = "held";
      if (type !== "ready") return;
      early.is = plain ? "plain" : /\.html$/i.test(early.main) ? "ready" : "asked"; // a webpage starts as soon as it has its files
      if (early.is === "asked") give(early.frame, false, true);
      return;
    }
    if (!e.source || e.source !== (next ?? frame)?.contentWindow) return;
    if (type === "held") return go(next ?? frame!);
    if (type === "went") {
      answered();
      return earlySize && resize(...earlySize);
    }
    if (type === "ready") {
      if (e.source !== next?.contentWindow) return;
      answered();
      return give(next, plain);
    }
    if (type === "size") return resize(w, h);
    if (type === "text") {
      root.classList.toggle("is-text", !!on);
      if (on) openConsole(true);
      return;
    }
    if (type === "clear") return clear();
    if (type === "ask") {
      askForm.querySelector("span")!.textContent = String(text).slice(0, 5000);
      answer.ariaLabel = String(text).trim().slice(0, 200) || "Answer";
      answer.value = "";
      askForm.hidden = false;
      openConsole(true);
      const at = document.activeElement; // not while you're typing in the editor
      if (at === document.body || at === frame || root.contains(at)) answer.focus();
      return;
    }
    if (!["log", "info", "warn", "error", "blocked"].includes(type)) return;
    const blocked = type === "blocked";
    const path = names.get(file), where = line ? ` (${[path, `line ${+line}`].filter(Boolean).join(", ")})` : block && path !== mainOf(program.files) ? ` (${path})` : "";
    const p = addLine(blocked ? "error" : type, (blocked ? "Programs can't load from " : "") + String(text).slice(0, 5000) + where);
    if (type === "error" && typeof block === "string") onBlock?.(block, path);
    const site = URL.parse(String(text))?.hostname;
    if (blocked && !sites.has(site)) p.append(requestButton(String(text)));
    if (blocked) sites.add(site);
  };

  // saves room for the scrollbar so a tall canvas doesn't also scroll sideways
  const watch = new ResizeObserver(() => {
    if (pane) fit();
    else stage.classList.toggle("is-tall", screen.offsetHeight > stage.offsetHeight);
  });
  watch.observe(stage);
  if (!pane) watch.observe(screen);

  play.onclick = restartButton.onclick = () => run();
  stopButton.onclick = async () => {
    const was = frame;
    if (!next && was) {
      stopButton.disabled = true;
      const { url, card } = await picture();
      if (next || frame !== was) return;
      if (url) {
        program.thumb = card;
        showThumb();
        thumb.src = url;
        onStop?.(card);
      }
    }
    stop();
    play.focus();
    getReadySoon();
  };
  // Restart without changing anything. There's a moment between pointing at it and pressing it
  restartButton.onpointerenter = () => { if (!restartButton.disabled) getReady(); };
  root.onpointerenter = () => { if (!frame && !next) getReady(); };
  clearButton.onclick = clear;
  consoleButton.onclick = () => openConsole(!!panel.hidden);
  askForm.onsubmit = e => {
    e.preventDefault();
    addLine("log", askForm.querySelector("span")!.textContent + answer.value);
    askForm.hidden = true;
    frame?.contentWindow!.postMessage({ type: "answer", text: answer.value }, "*");
  };
  let playing: Window["playing"];
  fullButton.onclick = () => {
    const id = location.pathname.split("/")[2]!;
    window.playing = playing = { [id]: () => program }; // the new tab runs this, so it has what you haven't saved
    stop(); // or you'd hear it twice
    drop();
    window.open("/full/" + id);
  };
  addEventListener("message", onMessage);
  addEventListener("resize", fit);

  return {
    run,
    stop,
    picture: async () => (await picture()).card,
    /** Swaps in new code. A running program keeps going until you call run */
    load(p: Program) {
      const was = program;
      program = { ...p, size: p.size ?? (p.name === was.name ? was.size : undefined) };
      if (program.thumb !== was.thumb) showThumb();
      if (program.size !== was.size) fit();
      getReadySoon();
    },
    /** Runs again once you stop typing, unless something else runs or stops it first */
    runSoon() { clearTimeout(soon); soon = setTimeout(run, 1000, false); },
    get running() { return !!(frame || next); },
    destroy() {
      stop();
      clearTimeout(soonEarly);
      drop();
      watch.disconnect();
      removeEventListener("message", onMessage);
      removeEventListener("resize", fit);
      if (window.playing === playing) delete window.playing; // or a full screen tab gets old code
      root.replaceChildren();
    },
  };
}
