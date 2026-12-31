// Runs inside every program. Sends RunThisThing its console, its size if it's only a canvas, and a picture when asked
// ponytail: video calls ignore the rules in _headers and give away your IP address, so they're gone. A page inside the
// program can still get them back. No browser has a rule against that yet
const spy = () => {
  /* RunThisThing names the window one of these when it's a banner or in a post, so its picture is twice as sharp */
  const isBanner = window.name === "banner", sharp = isBanner || window.name === "post";
  if (sharp) Object.defineProperty(window, "devicePixelRatio", { value: 2 });
  delete window.RTCPeerConnection;
  delete window.webkitRTCPeerConnection;
  const send = data => parent.postMessage(data, "*");
  const { setTimeout: later } = window, clock = performance;
  /* only the newest lines stay in the console, so a loop that prints nonstop skips the ones nobody would see */
  let said = 0, rest = [];
  const sendRest = () => { rest.forEach(send); rest = []; };
  const text = a => {
    try { return typeof a === "string" ? a : a instanceof Error ? String(a) : JSON.stringify(a) ?? String(a); }
    catch { return String(a); }
  };
  const say = (type, ...a) => {
    if (!said++) later(() => { sendRest(); said = 0; });
    const line = { type, text: a.map(text).join(" ").slice(0, 5000) };
    if (said < 1000) return send(line);
    rest.push(line);
    if (rest.length > 200) rest.shift();
  };
  for (const type of ["log", "info", "warn", "error"]) {
    const old = console[type];
    console[type] = (...a) => { old(...a); say(type, ...a); };
  }
  console.clear = () => { rest = []; send({ type: "clear" }); };
  /* index.html makes loops ask this in browsers where one that never ends would freeze all of RunThisThing */
  let count = 0, began = 0;
  window.$slow = () => {
    if (++count < 1000) return;
    const now = clock.now();
    if (!began) { began = now; later(() => began = 0); }
    if (now - began > 5000) return true; /* count stays, so catching the error doesn't keep it going */
    count = 0;
  };
  const blocked = new Set();
  addEventListener("securitypolicyviolation", e => {
    if (!blocked.has(e.blockedURI)) send({ type: "blocked", text: e.blockedURI });
    blocked.add(e.blockedURI);
  });
  addEventListener("error", ({ target: t, message, filename, lineno, error }) => t === window
    ? (([file, line, block]) => (sendRest(), send({ type: "error", text: message, file, line, block })))(window.lineOf?.(filename, lineno, error) ?? [filename, lineno])
    : setTimeout(() => {
      const from = t.getAttribute("src") ?? t.getAttribute("href");
      if (from ? !blocked.has(t.src || t.href) : !blocked.size) say("error", "Couldn't load " + (from ?? "an import"));
    }), true);
  addEventListener("unhandledrejection", ({ reason }) => { /* p5.js runs setup and draw this way. The first of your own files in the stack is where it went wrong */
    const here = new URL(".", location).href, [file, line] = window.placeOf?.(reason) ?? [...String(reason?.stack).matchAll(/(https?:[^\s()@]+\.\w+):(\d+):\d+/g)].find(([, file]) => file.startsWith(here))?.slice(1) ?? [];
    sendRest();
    send({ type: "error", text: text(reason).slice(0, 5000), file, line });
  });

  let canvas;
  const size = () => {
    const { width, height } = canvas?.getBoundingClientRect() ?? {};
    send({ type: "size", w: Math.ceil(width), h: Math.ceil(height) });
  };
  const watch = new ResizeObserver(size), added = new MutationObserver(() => look());
  const look = () => {
    const seen = box => [...box.childNodes].filter(n => n.nodeType === 1 ? !n.matches("script, style, link, meta, title, template") : n.nodeType === 3 && n.data.trim());
    let all = seen(document.body);
    if (window.p5 && all.length === 1 && all[0].nodeName === "MAIN") { /* p5.js puts its canvas in one. This all ends up on one line, so no // comments */
      added.observe(all[0], { childList: true });
      all = seen(all[0]);
    }
    const only = all.length === 1 && all[0].nodeName === "CANVAS" ? all[0] : null;
    if (only === canvas) return;
    watch.disconnect();
    canvas = only;
    document.documentElement.style.overflow = canvas ? "hidden" : "";
    document.body.style.margin = canvas ? "0" : "";
    if (canvas) { canvas.style.display = "block"; watch.observe(canvas); }
    size();
  };
  const painted = e => { const s = getComputedStyle(e); return s.backgroundImage !== "none" || s.backgroundColor !== "rgba(0, 0, 0, 0)" ? s.background : ""; };
  const drawPage = async (w, h) => {
    const copy = document.documentElement.cloneNode(true);
    const real = document.querySelectorAll("canvas");
    copy.querySelectorAll("canvas").forEach((c, i) => {
      const img = document.createElement("img");
      for (const a of c.attributes) img.setAttribute(a.name, a.value);
      img.src = real[i].toDataURL();
      c.replaceWith(img);
    });
    copy.querySelectorAll("script, style, link").forEach(e => e.remove());
    const style = document.createElement("style");
    const rules = s => { try { return [...s.cssRules].map(r => r.styleSheet ? rules(r.styleSheet) : r.cssText).join(" "); } catch { return ""; } };
    style.textContent = [...document.styleSheets].map(rules).join(" ");
    copy.querySelector("head").append(style);
    copy.style.cssText += "; display: block; box-sizing: border-box; overflow: hidden; width: " + w + "px; height: " + h + "px; background: " + (painted(document.documentElement) || painted(document.body) || "#fff");
    /* the body's background fills the whole page when html has none */
    if (!painted(document.documentElement)) copy.querySelector("body").style.background = "none";
    /* a picture of a page can't load anything, so its pictures have to be inside it */
    await Promise.all([...copy.querySelectorAll("img[src]")].filter(i => !i.src.startsWith("data:")).map(async i => {
      try {
        const file = await (await fetch(i.src)).blob();
        i.src = await new Promise(done => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(file); });
      } catch {}
    }));
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><foreignObject width="100%" height="100%">' + new XMLSerializer().serializeToString(copy) + "</foreignObject></svg>");
    await img.decode();
    return img;
  };
  const shot = (from, w, h, by = 1) => {
    const scale = by * (sharp ? Math.min(2, 2400 / Math.max(w, h)) : Math.min(1, 400 / Math.min(w, h), 1200 / Math.max(w, h)));
    const out = document.createElement("canvas");
    out.width = w * scale;
    out.height = h * scale;
    const pen = out.getContext("2d");
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, out.width, out.height);
    pen.drawImage(from, 0, 0, out.width, out.height);
    const url = out.toDataURL("image/jpeg", sharp ? .9 : .8);
    return url.length > 9e5 && by > .1 ? shot(from, w, h, by / 2) : url; /* RunThisThing doesn't take bigger ones */
  };
  const picture = async () => {
    let url = "", card;
    if (window.onlyText || window.loadingNote?.isConnected) return send({ type: "picture", url });
    try {
      /* has to be in the same frame as the drawing, or WebGL comes out blank. Hidden programs don't get frames */
      await new Promise(r => { requestAnimationFrame(r); setTimeout(r, 100); });
      const w = canvas ? canvas.width : innerWidth, h = canvas ? canvas.height : innerHeight;
      url = shot(canvas ?? await drawPage(w, h), w, h);
      /* cards are square and show the middle. That works for games, but pages get laid out again to fit */
      const side = Math.min(w, h), game = canvas || [...document.querySelectorAll("canvas")].some(c => c.clientWidth * c.clientHeight > w * h / 2);
      if (!game && isBanner) card = shot(await drawPage(1200, 200), 1200, 200);
      else if (!game && w !== h) card = shot(await drawPage(side, side), side, side);
    } catch {}
    send({ type: "picture", url, card });
  };
  addEventListener("message", e => {
    if (e.source !== parent || e.data?.type !== "picture") return;
    e.stopImmediatePropagation();
    picture();
  });

  addEventListener("DOMContentLoaded", () => {
    look();
    added.observe(document.body, { childList: true });
  });
};

// one line so line numbers in errors stay right, and after the doctype so it still counts
const tag = `<script>(${String(spy).replace(/\r?\n\s*/g, " ")})()</script>`;
const withSpy = html => html.replace(/^(\s*<!doctype[^>]*>)?/i, found => found + tag);

// a .pjs file is only code, so this is the page around it. It has the other files too, so they can be imported
const isPjs = path => /\.pjs$/i.test(path);
const pjsPage = (main, files) => `<!doctype html><meta charset="utf-8"><title></title><body><canvas width="400" height="400"></canvas><script src="${origin}/pjs-lib.js?start"></script><script src="${origin}/pjs.js?start"></script><script>runPjs(...${JSON.stringify([main, files]).replaceAll("<", "\\u003c")})</script>`;

// the same for a .p5 file
const isP5 = path => /\.p5$/i.test(path);
const p5Page = (main, files) => `<!doctype html><meta charset="utf-8"><title></title><body><script src="https://cdn.jsdelivr.net/npm/p5@2.4.0/lib/p5.min.js" crossorigin></script><script src="${origin}/pjs-lib.js?start"></script><script src="${origin}/pjs.js?start"></script><script>runP5(...${JSON.stringify([main, files]).replaceAll("<", "\\u003c")})</script>`;

// shows while a language loads. The logo runs under it if that takes a while. It's in the page because an old sw.js
// can still be adding the last version of spy
const $loading = name => {
  const note = window.loadingNote = document.body.appendChild(document.createElement("p")), words = note.textContent = "Loading " + name;
  setTimeout(async () => {
    try {
      const svg = note.isConnected && await (await fetch(origin + "/run.svg?start")).text();
      if (!note.isConnected || note.textContent !== words) return;
      note.insertAdjacentHTML("beforeend", svg);
      note.lastElementChild.style.cssText = "display: block; margin-top: 16px; color: #8a8a8a; --g: currentColor";
    } catch {}
  }, 500);
  return note;
};
const loadingTag = `<script>const $loading = ${$loading}</script>`;

// the same for a .py file
const isPy = path => /\.py$/i.test(path);
const pyPage = (main, files) => `<!doctype html><meta charset="utf-8"><title></title><style>p { font: 16px system-ui, sans-serif; margin: 16px; }</style>${loadingTag}<script src="https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.js"></script><script src="${origin}/py.js?start"></script><body><script>document.currentScript.remove(); runPy(...${JSON.stringify([main, files]).replaceAll("<", "\\u003c")})</script>`;

// and for a .sql file
const isSql = path => /\.sql$/i.test(path);
const sqlPage = (main, files) => `<!doctype html><meta charset="utf-8"><title></title><style>body { font: 16px system-ui, sans-serif; margin: 16px; } table { border-collapse: collapse; margin: 0 0 16px; } th, td { border: 1px solid #bbb; padding: 4px 10px; text-align: left; white-space: pre-wrap; } th { background: #eee; } .number { text-align: right; } .none { color: #666; }</style>${loadingTag}<script src="${origin}/sql.js?start"></script><body><script>document.currentScript.remove(); runSql(...${JSON.stringify([main, files]).replaceAll("<", "\\u003c")})</script>`;

// and for a .lua file
const isLua = path => /\.lua$/i.test(path);
const luaPage = (main, files) => `<!doctype html><meta charset="utf-8"><title></title><style>p { font: 16px system-ui, sans-serif; margin: 16px; }</style>${loadingTag}<script src="https://cdn.jsdelivr.net/npm/wasmoon@1.16.0/dist/index.js"></script><script src="${origin}/lua.js?start"></script><body><script>document.currentScript.remove(); runLua(...${JSON.stringify([main, files]).replaceAll("<", "\\u003c")})</script>`;

// and for a .rb file
const isRb = path => /\.rb$/i.test(path);
const rbPage = (main, files) => `<!doctype html><meta charset="utf-8"><title></title><style>p { font: 16px system-ui, sans-serif; margin: 16px; }</style>${loadingTag}<script src="https://cdn.jsdelivr.net/npm/@ruby/wasm-wasi@2.10.1/dist/browser.umd.js"></script><script src="${origin}/rb.js?start"></script><body><script>document.currentScript.remove(); runRb(...${JSON.stringify([main, files]).replaceAll("<", "\\u003c")})</script>`;

// and for a .c or .cpp file
const isC = path => /\.c$/i.test(path);
const isCpp = path => /\.(cpp|cc)$/i.test(path);
const cPage = (main, files) => `<!doctype html><meta charset="utf-8"><title></title><style>p { font: 16px system-ui, sans-serif; margin: 16px; }</style>${loadingTag}<script src="${origin}/c.js?start"></script><body><script>document.currentScript.remove(); runC(...${JSON.stringify([main, files]).replaceAll("<", "\\u003c")})</script>`;

// and for a .cs file
const isCs = path => /\.cs$/i.test(path);
const csPage = (main, files) => cPage(main, files).replace("/c.js?start", "/cs.js?start").replace("runC(", "runCs(");

// and for a .glsl file
const isGlsl = path => /\.glsl$/i.test(path);
const glslPage = (main, files) => `<!doctype html><meta charset="utf-8"><title></title><body><canvas width="400" height="400"></canvas><script src="${origin}/glsl.js?start"></script><script>runGlsl(...${JSON.stringify([main, files]).replaceAll("<", "\\u003c")})</script>`;

// and for a .blocks file, which turns into PJS
const isBlocks = path => /\.blocks$/i.test(path);
const blocksPage = (main, files) => pjsPage(main, files).replace("<script>runPjs(", `<script src="https://cdn.jsdelivr.net/npm/blockly@13.5.1/blockly.min.js"></script><script src="${origin}/blocks.js?start"></script><script>runBlocks(`);

// A page can load before anyone presses Run. It gets its language ready, and the program only starts once the files come.
// They're usually the same ones it already has
const $early = (main, files, isSite, types) => {
  window.$had = files;
  window.$files = new Promise(done => addEventListener("message", async function go(e) {
    if (e.source !== parent || !isSite(e.origin) || e.data?.type !== "go") return;
    removeEventListener("message", go);
    const had = new Map(files), base = location.pathname.slice(0, location.pathname.length - main.split("/").map(encodeURIComponent).join("/").length);
    const at = path => base + path.split("/").map(encodeURIComponent).join("/");
    try {
      const cache = await caches.open("files");
      await Promise.all(e.data.files.map(([path, text]) => {
        const same = had.get(path) === text;
        had.delete(path);
        return !same && path !== main && cache.put(at(path), new Response(text, { headers: { "content-type": (types[path.split(".").pop().toLowerCase()] ?? "text/plain") + "; charset=utf-8" } }));
      }));
      await Promise.all([...had.keys()].map(path => path !== main && cache.delete(at(path))));
    } catch (e) { console.error(e); }
    parent.postMessage({ type: "went" }, "*");
    done(e.data.files);
  }));
  parent.postMessage({ type: "held" }, "*");
};
const isSite = origin => origin === "https://runthisthing.com" || location.hostname.endsWith(".localhost") && /^http:\/\/localhost:\d+$/.test(origin);
const fileTypes = { html: "text/html", css: "text/css", js: "text/javascript", ts: "text/javascript", mjs: "text/javascript", json: "application/json", svg: "image/svg+xml" };
const earlyPage = (page, main, files) => {
  const json = x => JSON.stringify(x).replaceAll("<", "\\u003c");
  return page.replace("<title></title>", found => `${found}<script>(${$early})(${json(main)}, ${json(files)}, ${isSite}, ${json(fileTypes)})</script>`)
    // these four don't have anything to wait for, so they start all at once
    .replace(/(run\w+)\(\.\.\.[^<]*(?=<\/script>$)/, (_, name) => /Pjs|P5|Blocks|Glsl/.test(name) ? `$files.then(files => ${name}(${json(main)}, files))` : `${name}(${json(main)}, $files)`);
};

/** The page around a main file that isn't one */
const pageFor = (main, files) => isPjs(main) ? pjsPage(main, files) : isP5(main) ? p5Page(main, files) : isPy(main) ? pyPage(main, files) : isSql(main) ? sqlPage(main, files) : isLua(main) ? luaPage(main, files) : isRb(main) ? rbPage(main, files) : isC(main) || isCpp(main) ? cPage(main, files) : isCs(main) ? csPage(main, files) : isGlsl(main) ? glslPage(main, files) : isBlocks(main) ? blocksPage(main, files) : undefined;
