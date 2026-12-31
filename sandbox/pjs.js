// Runs .pjs programs. They're JavaScript with drawing built in, like ellipse and mouseX. The page comes from pjsPage in spy.js.
// .p5 programs are at the end

// Finds a file from another one, like ../a.js
const findFile = (files, to, from) => {
  const site = "https://here.invalid/", url = URL.parse(to, site + from.split("/").map(encodeURIComponent).join("/"));
  if (!url?.href.startsWith(site)) return;
  let path = url.pathname.slice(1);
  try { path = decodeURIComponent(path); } catch {}
  return files.has(path) ? path : undefined;
};

// Puts a check at the start of a loop
const inLoop = ({ type, node }, check) => {
  if (!/^(For|While|Do)Statement$/.test(type.name)) return [];
  const body = type.name === "DoStatement" ? node.firstChild.nextSibling : node.lastChild;
  return body.name === "Block" ? [{ from: body.from + 1, text: check }] : [{ from: body.from, text: "{" + check }, { from: body.to, text: "}" }];
};

// The same for a webpage's JavaScript, see index.html. $slow is in spy.js, but workers don't have it
const checkLoops = (code, parser) => {
  if (!/\b(for|while|do)\b/.test(code)) return code;
  const edits = [];
  let broken = false, out = "", at = 0;
  parser.parse(code).iterate({ enter: found => {
    broken ||= found.type.isError;
    edits.push(...inLoop(found, 'if(globalThis.$slow?.())throw new globalThis.Error("This loop ran for too long.");'));
  } });
  if (broken) return code; // the browser says what's wrong with it
  for (const e of edits.sort((a, b) => a.from - b.from)) { out += code.slice(at, e.from) + e.text; at = e.from; }
  return out + code.slice(at);
};

// Makes one program out of the main file and what it imports, like import "player.pjs". They share everything.
// It also puts a check in every loop, so one that never ends stops instead of freezing
const joinFiles = (files, main, parser) => {
  const done = new Set(), parts = []; // parts are which line of which file each piece came from
  let out = "", lines = 1, wrong, is3D = false;
  const add = file => {
    done.add(file);
    const code = files.get(file), edits = [];
    let broken;
    parser.parse(code).iterate({ enter: found => {
      const { type, from, to, node } = found;
      if (type.isError) broken ??= from;
      if (type.name === "CallExpression" && /^size\s*\([^]*\b(P3D|OPENGL|WEBGL)\b/.test(code.slice(from, to))) is3D = true;
      const name = type.name === "ImportDeclaration" && !node.getChild("from") && node.getChild("String");
      if (name) edits.push({ from, to, file: code.slice(name.from + 1, name.to - 1) });
      edits.push(...inLoop(found, `if($slow())throw new $Error("This loop ran for too long.");`));
    } });
    const lineOf = at => code.slice(0, at).split("\n").length;
    if (broken !== undefined) wrong ??= { file, line: lineOf(broken) };
    let at = 0;
    const put = to => { const text = code.slice(at, to); out += text; lines += text.split("\n").length - 1; at = to; };
    const next = line => { out += "\n"; parts.push({ from: ++lines, file, line }); };
    if (file === main) parts.push({ from: 1, file, line: 1 });
    else next(1);
    for (const e of edits.filter(e => e.file || broken === undefined).sort((a, b) => a.from - b.from)) {
      put(e.from);
      if (!e.file) { out += e.text; continue; }
      const path = findFile(files, e.file, file);
      if (!path) throw { file, line: lineOf(e.from), message: `There's no file called ${e.file}.` };
      at = e.to;
      if (done.has(path)) continue;
      add(path);
      next(lineOf(at));
    }
    put(code.length);
  };
  add(main);
  const where = line => { const p = parts.findLast(p => p.from <= line); return { file: p.file, line: p.line + line - p.from }; };
  return { code: out, is3D, wrong, where };
};

const addressOf = (main, file) => {
  const page = location.href.split(/[?#]/)[0], encode = path => path.split("/").map(encodeURIComponent).join("/");
  return location.protocol === "blob:" ? file : page.slice(0, page.length - encode(main).length) + encode(file);
};

// blocks is which block each line came from, when there are any
/** Gives a canvas twice the pixels without the program knowing, so its picture is sharp on banners and posts */
const double = canvas => {
  const pen = canvas.getContext("2d"), real = CanvasRenderingContext2D.prototype, reset = () => real.setTransform.call(pen, 2, 0, 0, 2, 0, 0);
  const small = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d");
  for (const side of ["width", "height"]) {
    const { get, set } = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, side), size = canvas[side];
    Object.defineProperty(canvas, side, { get: () => get.call(canvas) / 2, set: n => { set.call(canvas, n * 2); canvas.style[side] = n + "px"; reset(); } });
    canvas[side] = size;
  }
  pen.resetTransform = reset;
  pen.setTransform = (...to) => { reset(); if (typeof to[0] === "object") to = ["a", "b", "c", "d", "e", "f"].map(k => to[0][k]); if (to.length) real.transform.apply(pen, to); };
  pen.getImageData = (x, y, w, h) => { const to = small(w, h); to.drawImage(canvas, x * 2, y * 2, w * 2, h * 2, 0, 0, w, h); return to.getImageData(0, 0, w, h); };
  pen.putImageData = (data, x, y) => {
    const from = small(data.width, data.height);
    from.putImageData(data, 0, 0);
    pen.save(); reset(); pen.globalAlpha = 1; pen.shadowColor = "transparent"; pen.globalCompositeOperation = "source-over";
    pen.clearRect(x, y, data.width, data.height); pen.drawImage(from.canvas, x, y); pen.restore();
  };
};

const runPjs = (main, list, blocks) => {
  const files = new Map(list), page = location.href.split(/[?#]/)[0], address = file => addressOf(main, file);
  const fail = ({ file, line, message }) => dispatchEvent(new ErrorEvent("error", { message, filename: address(file), lineno: line }));
  let all;
  try { all = joinFiles(files, main, jsParser); }
  catch (e) { if (e.file) return void fail(e); throw e; }
  // spy.js asks this. When drawing goes wrong inside pjs-lib.js, the line that matters is the one in the program
  window.lineOf = (file, line, error) => {
    if (blocks && error?.block) return [address(error.file), undefined, error.block];
    if (/\/pjs(-lib)?\.js\?start$/.test(file)) line = +error?.stack?.split(page + ":")[1]?.split(":")[0];
    // Firefox and Safari don't use the program's own address
    else if (!error || file !== page && !/^(undefined)?$| > eval$/.test(file ?? "")) return [file, line];
    if (!line) return [];
    const at = all.where(line);
    if (!blocks || at.file !== main) return [address(at.file), at.line];
    const from = blocks[at.line - 1];
    return [address(from?.file ?? main), undefined, from?.id];
  };

  Processing.logger = console;
  Processing.read = to => files.get(findFile(files, to, main));
  const sketch = new Processing.Sketch(p => { p.draw = () => {}; });
  sketch.options.globalKeyEvents = true;
  if (/^(banner|post)$/.test(window.name) && !all.is3D) double(document.querySelector("canvas"));
  const p = new Processing(document.querySelector("canvas"), sketch);
  p.angleMode = "degrees";
  // Firefox doesn't do this by itself, and then focused is never true
  addEventListener("pointerdown", () => p.externals.canvas.focus({ preventScroll: true }), true);
  if (all.is3D) p.size(400, 400, p.P3D); // a canvas can't go from 2D to 3D later
  else p.size(400, 400);
  p.background(255);

  let count = 0, began = 0, longest = 5000;
  const slow = () => {
    if (++count < 1000) return;
    const now = performance.now();
    if (!began) { began = now; setTimeout(() => began = 0); }
    if (now - began < longest) return void (count = 0);
    p.noLoop(); // count stays, so catching the error doesn't keep it going
    return true;
  };

  const missing = new Set();
  const miss = (what, name) => {
    if (!missing.has(name)) console.warn(`There's no ${what} called ${name} here.`);
    missing.add(name);
  };
  Object.assign(p, {
    print: p.println,
    debug: console.log,
    getImage(name) {
      miss("picture", name);
      const img = new p.PImage(100, 100, p.ARGB), pen = img.sourceImg.getContext("2d");
      pen.fillStyle = "#ccc";
      pen.fillRect(0, 0, 100, 100);
      pen.strokeStyle = "#888";
      pen.strokeRect(.5, .5, 99, 99);
      return img;
    },
    getSound(name) { miss("sound", name); return {}; },
    playSound() {},
    Program: { restart: () => location.reload(), settings: () => ({}), assertEqual() {}, runTests() {} },
    KAInfiniteLoopSetTimeout(ms) { longest = Math.max(longest, ms); }, // old programs use these two
    __env__: p,
  });

  // everything in p becomes a variable around the program, which is a lot faster than with. What changes stays the same in both
  const ok = name => { try { return !!new Function("var " + name); } catch {} };
  const names = [];
  for (const n in p) if (/^[\w$]+$/.test(n) && ok(n)) names.push(n);
  const isEvent = n => /^(draw|setup|(mouse|key)(Clicked|Dragged|Moved|Pressed|Released|Scrolled|Over|Out|Typed)|touch[A-Z]\w*)$/.test(n);
  const link = some => `Object.defineProperties($p,{${some.map(n => `${n}:{configurable:true,enumerable:true,get:()=>${n},set:$v=>{${n}=$v}}`)}});`;
  const events = names.filter(isEvent), values = names.filter(n => !isEvent(n) && typeof p[n] !== "function");

  const start = `(function($p,$slow,$Error){var ${names.map(n => `${n}=$p.${n}`)};${link(values)}{${link(events)}`;
  let run;
  try {
    run = (0, eval)(`${start}${all.code}\n}})\n//# sourceURL=${page}`);
  } catch (e) {
    p.noLoop();
    return void fail({ file: main, ...all.wrong, message: "Uncaught " + e });
  }
  let fine;
  try {
    run.call(p, p, slow, Error);
    fine = true;
  } finally { if (!fine) p.noLoop(); }
};

// .p5 programs. It's a real script, so it acts like one on a webpage, and p5.js starts it the same way
const runP5 = async (main, list) => {
  if (!window.p5) return; // it couldn't load, and spy.js said so
  const address = file => addressOf(main, file), fail = ({ file, line, message }) => dispatchEvent(new ErrorEvent("error", { message, filename: address(file), lineno: line }));
  let all;
  try { all = joinFiles(new Map(list), main, jsParser); }
  catch (e) { if (e.file) return void fail(e); throw e; }
  const src = URL.createObjectURL(new Blob([all.code], { type: "text/javascript" }));
  const at = line => { const { file, line: there } = all.where(+line); return [address(file), there]; };
  // spy.js asks these two. When something goes wrong inside p5.js, the line that matters is the one in the program
  window.placeOf = error => { const line = parseInt(String(error?.stack).split(src + ":")[1]); return line ? at(line) : undefined; };
  window.lineOf = (file, line, error) => file === src ? at(line) : placeOf(error) ?? [file, line];
  window.$Error = Error;
  const slow = window.$slow;
  window.$slow = () => slow() && (p5.instance?.noLoop(), true);
  // p5.js looks for setup and draw once, when the page is done loading. The files can come after that
  if (document.readyState !== "complete") await new Promise(done => addEventListener("load", done));
  setTimeout(() => document.head.append(Object.assign(document.createElement("script"), { src, onload: () => {
    if ([window.setup, window.draw].some(f => typeof f === "function") && !p5.instance) new p5();
  } })));
};
