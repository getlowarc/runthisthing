// Runs .c and .cpp programs. xcc turns the .c ones into WebAssembly right here in the browser, and cpp.js does the .cpp ones. The page comes from cPage in spy.js
// xcc.zip is wccfiles.zip from https://tyfkda.github.io/xcc/, and xcc.txt is its license

// goes along with every program. sleep is only there for the ones that include unistd.h
const cPause = `__attribute__((import_module("page"), import_name("wait"))) void __wait(double ms);
static inline unsigned sleep(unsigned s) { __wait(s * 1000.0); return 0; }
static inline int usleep(unsigned us) { __wait(us / 1000.0); return 0; }
`;
// xcc's math.h is missing these
const cMath = `static inline double fmin(double a, double b) { return a < b ? a : b; }
static inline double fmax(double a, double b) { return a > b ? a : b; }
static inline double trunc(double x) { return x < 0 ? ceil(x) : floor(x); }
static inline double hypot(double a, double b) { return sqrt(a * a + b * b); }
static inline double cbrt(double x) { return x < 0 ? -pow(-x, 1.0 / 3) : pow(x, 1.0 / 3); }
static inline long lround(double x) { return (long)round(x); }
static inline long lroundf(float x) { return (long)round(x); }
${"sin cos tan asin acos atan sinh cosh tanh sqrt log log10 log2 exp floor ceil round trunc cbrt".split(" ").map(name => `static inline float ${name}f(float x) { return ${name}(x); }`).join("\n")}
${"atan2 pow fmod fmin fmax hypot copysign".split(" ").map(name => `static inline float ${name}f(float a, float b) { return ${name}(a, b); }`).join("\n")}
`;
const cHelp = folder => `#include <stdio.h>
#include <string.h>
extern char __cwd[];
__attribute__((constructor)) static void __place(void) { strcpy(__cwd, ${JSON.stringify(folder)}); }
void __flush(void) { fflush(stdout); }
`;

const unzip = async zip => {
  const at = new DataView(zip), files = new Map();
  let end = zip.byteLength - 22;
  while (at.getUint32(end, true) !== 0x06054b50) end--;
  for (let n = at.getUint16(end + 10, true), p = at.getUint32(end + 16, true); n--;) {
    const size = at.getUint32(p + 20, true), name = at.getUint16(p + 28, true), from = at.getUint32(p + 42, true);
    const start = from + 30 + at.getUint16(from + 26, true) + at.getUint16(from + 28, true), data = new Blob([zip.slice(start, start + size)]);
    const path = "/" + new TextDecoder().decode(new Uint8Array(zip, p + 46, name));
    if (!path.endsWith("/")) files.set(path, new Uint8Array(await (at.getUint16(p + 10, true) ? new Response(data.stream().pipeThrough(new DecompressionStream("deflate-raw"))) : data).arrayBuffer()));
    p += 46 + name + at.getUint16(p + 30, true) + at.getUint16(p + 32, true);
  }
  return files;
};

// Puts a countdown in every loop of a finished program. When it runs out, it calls page.turn, which gives back the next one.
// That's one more import, so every function after the imports moves up by one
const watchLoops = bytes => {
  let p = 8;
  const read = () => { let n = 0, by = 1, b; do { b = bytes[p++]; n += (b & 127) * by; by *= 128; } while (b & 128); return n; };
  const skip = () => { while (bytes[p++] & 128); };
  const num = n => { const all = []; do { all.push(n % 128 | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return all; };
  const word = text => [text.length, ...new TextEncoder().encode(text)];
  const parts = new Map();
  while (p < bytes.length) { const id = bytes[p++], size = read(); parts.set(id, [p, p += size]); }

  let functions = 0, globals = 0;
  const limits = () => { const flags = read(); read(); if (flags & 1) read(); };
  p = parts.get(2)[0];
  const imports = read(), importsAt = p;
  for (let i = imports; i--;) {
    for (const _ of [1, 2]) { const size = read(); p += size; }
    const kind = bytes[p++];
    if (kind === 0) { read(); functions++; }
    else if (kind === 3) { p += 2; globals++; }
    else { if (kind === 1) p++; limits(); }
  }
  const types = (p = parts.get(1)[0], read()), typesAt = p;
  let own = 0, ownAt = 0, ownEnd = 0;
  if (parts.has(6)) { [p, ownEnd] = parts.get(6); own = read(); ownAt = p; }
  const left = num(globals + own), turn = num(functions), moved = f => num(f < functions ? f : f + 1);
  const check = [0x23, ...left, 0x41, 1, 0x6b, 0x24, ...left, 0x23, ...left, 0x45, 0x04, 0x40, 0x10, ...turn, 0x24, ...left, 0x0b];

  const watch = end => {
    const all = [];
    let from = p;
    const copy = to => { while (from < to) all.push(bytes[from++]); from = p; };
    while (p < end) {
      const start = p, op = bytes[p++];
      if (op === 0x10 || op === 0x12 || op === 0xd2) { const f = read(); copy(start); all.push(op, ...moved(f)); }
      else if (op === 0x03) { skip(); copy(p); all.push(...check); }
      else if (op === 0x0e) for (let n = read() + 1; n--;) skip();
      else if (op === 0x11 || op === 0x13 || op >= 0x28 && op <= 0x3e) { skip(); skip(); }
      else if (op === 0x02 || op === 0x04 || op >= 0x06 && op <= 0x09 || op === 0x18 || op === 0x0c || op === 0x0d || op >= 0x20 && op <= 0x26 || op >= 0x3f && op <= 0x42 || op === 0xd0) skip();
      else if (op === 0x43) p += 4;
      else if (op === 0x44) p += 8;
      else if (op === 0xfc) { const more = read(); if (more > 7) skip(); if (more === 8 || more === 10 || more === 12 || more === 14) skip(); }
      else if (op > 0xc4 || op === 0x0a) throw Error("xcc made something new: " + op);
    }
    copy(end);
    return all;
  };

  const out = [bytes.slice(0, 8)], put = (id, body) => out.push([id, ...num(body.length)], body);
  if (!parts.has(6)) parts.set(6, [0, 0]);
  const order = [1, 2, 3, 4, 5, 13, 6, 7, 8, 9, 12, 10, 11]; // names and other notes get left out
  for (const id of order) if (parts.has(id)) {
    const [start, end] = parts.get(id);
    p = start;
    if (id === 1) put(id, [...num(types + 1), ...bytes.subarray(typesAt, end), 0x60, 0, 1, 0x7f]);
    else if (id === 2) put(id, [...num(imports + 1), ...bytes.subarray(importsAt, end), ...word("page"), ...word("turn"), 0, ...num(types)]);
    else if (id === 6) put(id, [...num(own + 1), ...bytes.subarray(ownAt, ownEnd), 0x7f, 1, 0x41, 1, 0x0b]);
    else if (id === 7) {
      const all = num(read());
      while (p < end) { const from = p, size = read(); p += size; const kind = bytes[p++]; all.push(...bytes.subarray(from, p)); const n = read(); all.push(...kind ? num(n) : moved(n)); }
      put(id, all);
    }
    else if (id === 8) put(id, moved(read()));
    else if (id === 9) {
      const all = num(read());
      while (p < end) {
        const from = p;
        if (read() !== 0 || bytes[p++] !== 0x41) throw Error("xcc made a new kind of table");
        skip(); p++;
        all.push(...bytes.subarray(from, p));
        const n = read();
        all.push(...num(n));
        for (let i = n; i--;) all.push(...moved(read()));
      }
      put(id, all);
    }
    else if (id === 10) {
      const all = [num(read())];
      while (p < end) {
        const size = read(), stop = p + size, from = p;
        for (let n = read(); n--; p++) skip();
        const body = [...bytes.subarray(from, p)].concat(watch(stop));
        all.push(num(body.length), body);
      }
      put(id, all.flat());
    }
    else put(id, bytes.subarray(start, end));
  }
  const all = new Uint8Array(out.reduce((n, part) => n + part.length, 0));
  let at = 0;
  for (const part of out) { all.set(part, at); at += part.length; }
  return all;
};

class CExit { constructor(code) { this.code = code; } }
// Runs a WebAssembly program with these files. print gets what it writes, and ask gives it what you type
const runWasm = async (module, args, files, { print, ask, page = {}, game }) => {
  const pauses = page.turn && "Suspending" in WebAssembly, text = new TextDecoder(), none = new Uint8Array();
  const argv = args.map(a => new TextEncoder().encode(a + "\0")), open = [{}, {}, {}, { folder: true }];
  let wasm, typed = none;
  const view = () => new DataView(wasm.memory.buffer), bytes = () => new Uint8Array(wasm.memory.buffer);
  const put = (at, n) => view().setUint32(at, n, true), put64 = (at, n) => view().setBigUint64(at, BigInt(n), true);
  const path = (at, size) => "/" + text.decode(bytes().slice(at, at + size)).split("/").filter(part => part && part !== ".").join("/");
  const isFolder = path => path === "/" || path === "/tmp" || [...files.keys()].some(file => file.startsWith(path + "/"));
  const spots = (at, n) => Array.from({ length: n }, (_, i) => [view().getUint32(at + i * 8, true), view().getUint32(at + i * 8 + 4, true)]);
  const about = (at, kind, size = 0) => { bytes().fill(0, at, at + 64); bytes()[at + 16] = kind; put64(at + 32, size); return 0; };
  // the numbers they give back are WASI's error codes. 8 is a bad file, 44 is one that isn't there
  const give = (at, n, got, take) => {
    let total = 0;
    for (const [to, size] of spots(at, n)) { const part = take(size); bytes().set(part, to); total += part.length; if (part.length < size) break; }
    put(got, total);
    return 0;
  };
  const wasi = {
    args_sizes_get(count, size) { put(count, argv.length); put(size, argv.reduce((n, a) => n + a.length, 0)); return 0; },
    args_get(list, at) { for (const a of argv) { put(list, at); bytes().set(a, at); list += 4; at += a.length; } return 0; },
    clock_time_get(_id, _precision, at) { put64(at, Math.round((performance.timeOrigin + performance.now()) * 1000) * 1000); return 0; },
    environ_sizes_get(count, size) { put(count, 0); put(size, 0); return 0; },
    environ_get() { return 0; },
    // what C++ sleeps with. It only ever waits for one thing
    async poll_oneoff(at, out, _n, got) {
      const until = Number(view().getBigUint64(at + 24, true)) / 1e6, id = view().getBigUint64(at, true);
      await page.wait(view().getUint16(at + 40, true) & 1 ? until - (view().getUint32(at + 16, true) ? performance.now() + performance.timeOrigin : Date.now()) : until);
      bytes().fill(0, out, out + 32);
      put64(out, id);
      put(got, 1);
      return 0;
    },
    fd_close(fd) { if (!open[fd]) return 8; open[fd] = undefined; return 0; },
    fd_fdstat_get(fd, at) { if (!open[fd]) return 8; bytes().fill(0, at, at + 24); bytes()[at] = fd < 3 ? 2 : 4; return 0; },
    fd_filestat_get(fd, at) { return !open[fd] ? 8 : fd < 3 ? about(at, 2) : about(at, 4, files.get(open[fd].path)?.length); },
    fd_prestat_get(fd, at) { if (!open[fd]?.folder) return 8; put(at, 0); put(at + 4, 1); return 0; },
    fd_prestat_dir_name(_fd, at) { bytes()[at] = 47; return 0; },
    fd_read(fd, at, n, got) {
      if (fd === 0) {
        const take = () => give(at, n, got, size => { const part = typed.subarray(0, size); typed = typed.subarray(size); return part; });
        if (typed.length || !ask) return take();
        return ask(() => wasm.__flush()).then(line => { typed = new TextEncoder().encode(line + "\n"); return take(); });
      }
      const file = open[fd];
      if (!file?.path) return 8;
      return give(at, n, got, size => { const part = (files.get(file.path) ?? none).subarray(file.at, file.at + size); file.at += part.length; return part; });
    },
    fd_seek(fd, by, from, got) {
      const file = open[fd];
      if (!file?.path) return 70;
      file.at = Math.max(0, Number(by) + (from === 1 ? file.at : from === 2 ? files.get(file.path)?.length ?? 0 : 0));
      put64(got, file.at);
      return 0;
    },
    fd_write(fd, at, n, got) {
      const file = open[fd];
      if (!file) return 8;
      let total = 0;
      for (const [from, size] of spots(at, n)) {
        const part = bytes().slice(from, from + size);
        total += size;
        if (fd < 3) { print(fd, part); continue; }
        let data = files.get(file.path) ?? none;
        const length = Math.max(data.length, file.at + size);
        // room to grow, so a lot of small writes don't copy it every time
        if (data.buffer.byteLength < length || data.byteOffset) { const bigger = new Uint8Array(length * 2); bigger.set(data); data = bigger; }
        data = new Uint8Array(data.buffer, 0, length);
        data.set(part, file.at);
        file.at += size;
        files.set(file.path, data);
      }
      put(got, total);
      return 0;
    },
    path_filestat_get(_fd, _flags, at, size, to) { const name = path(at, size); return files.has(name) ? about(to, 4, files.get(name).length) : isFolder(name) ? about(to, 3) : 44; },
    path_open(_fd, _look, at, size, how, _rights, _inherit, flags, got) {
      const name = path(at, size), has = files.has(name);
      if (!has && !(how & 1)) return 44;
      if (has && how & 4) return 20;
      if (!has || how & 8) files.set(name, none);
      put(got, open.push({ path: name, at: flags & 1 ? files.get(name).length : 0 }) - 1);
      return 0;
    },
    path_unlink_file(_fd, at, size) { return files.delete(path(at, size)) ? 0 : 44; },
    proc_exit(code) { throw new CExit(code); },
    random_get(at, size) { for (let i = 0; i < size; i += 65536) crypto.getRandomValues(bytes().subarray(at + i, at + Math.min(size, i + 65536))); return 0; },
  };
  const wait = f => pauses ? new WebAssembly.Suspending(f) : f;
  // 52 means it can't do that here
  const imports = { wasi_snapshot_preview1: new Proxy({ ...wasi, fd_read: ask ? wait(wasi.fd_read) : wasi.fd_read, poll_oneoff: wait(wasi.poll_oneoff) }, { get: (all, name) => all[name] ?? (() => 52) }), page: Object.fromEntries(Object.entries(page).map(([name, f]) => [name, wait(f)])), ...game && { raylib: game.does(() => wasm.memory.buffer) } };
  wasm = (await WebAssembly.instantiate(module, imports)).exports;
  try { await (pauses ? WebAssembly.promising(wasm._start) : wasm._start)(); }
  catch (e) {
    if (e instanceof CExit) return e.code;
    try { wasm.__flush?.(); } catch {} // the rest of the last line
    const at = wasm.__lost?.(+(e instanceof WebAssembly.Exception)), text = at && new TextDecoder().decode(bytes().slice(at, bytes().indexOf(0, at)));
    if (text) throw Error(text);
    throw e;
  }
  return 0;
};

const runC = async (main, list) => {
  const home = "/program/", folder = (home + main).replace(/\/[^/]*$/, "");
  const page = location.href.split(/[?#]/)[0], base = page.slice(0, page.length - main.split("/").map(encodeURIComponent).join("/").length);
  const address = file => location.protocol === "blob:" ? file : base + file.split("/").map(encodeURIComponent).join("/");
  const cpp = !/\.c$/i.test(main), note = $loading(cpp ? "C++" : "C");

  // the console only keeps 200 lines, so a program that prints nonstop doesn't send them all
  let lines = [], timer;
  const flush = () => {
    clearTimeout(timer);
    timer = 0;
    for (const [type, text] of lines.splice(0)) console[type](text);
  };
  const say = (type, text) => {
    lines.push([type, text]);
    if (lines.length > 400) lines = lines.slice(-200);
    timer ||= setTimeout(flush, 100);
  };
  const fail = (message, file, lineno = 0) => { flush(); dispatchEvent(new ErrorEvent("error", { message, filename: file && address(file), lineno })); };
  // what it wrote since its last full line
  const held = ["", "", ""], readers = held.map(() => new TextDecoder()), types = ["", "log", "warn"];
  const print = (fd, bytes) => {
    const all = (held[fd] + readers[fd].decode(bytes, { stream: true })).split("\n");
    held[fd] = all.pop();
    for (const line of all) say(types[fd], line);
    if (held[fd].length > 10_000) finish(fd);
  };
  const finish = fd => { if (held[fd]) say(types[fd], held[fd]); held[fd] = ""; };

  const inCode = (list, what) => list.some(([path, text]) => /\.(c|cpp|cc|h|hpp)$/i.test(path) && what.test(text)), usesRaylib = /^[ \t]*#[ \t]*include[ \t]*[<"]ray(lib|math)\.h/m;
  let raylib, files = new Map(), cc;
  const getRaylib = () => raylib ??= new Promise((done, stop) => document.head.append(Object.assign(document.createElement("script"), { src: origin + "/raylib.js?start", onload: done, onerror: () => stop(Error("raylib.js")) })));
  const encode = text => new TextEncoder().encode(text), clang = cpp && new Worker(origin + "/cpp.js?start");
  let turn = Promise.resolve();
  /** Has the worker build it, one at a time */
  const make = async list => {
    const program = list.filter(([path]) => !path.endsWith("/")), draws = inCode(program, usesRaylib);
    if (draws) await getRaylib();
    const files = new Map(program.map(([path, text]) => [home + path, encode(text)]));
    if (draws) for (const path in raylibFiles) files.set(path.replace("/usr", ""), encode(raylibFiles[path]));
    const sources = program.map(([path]) => home + path).filter(path => /\.(c|cpp|cc)$/i.test(path));
    return turn = turn.catch(() => {}).then(() => new Promise((done, stop) => {
      clang.onmessage = ({ data }) => data.lost ? stop(Error(data.lost)) : done(data);
      clang.onerror = () => stop(Error("cpp.js"));
      clang.postMessage({ files, sources: [...draws ? ["/lib/raylib.c"] : [], ...sources], main: home + main, folder });
    }));
  };
  let program, sources, draws, built;
  try {
    const xcc = !cpp && fetch(origin + "/xcc.zip?start").then(r => { if (!r.ok) throw Error("xcc.zip " + r.status); return r.arrayBuffer(); }).then(async zip => {
      files = await unzip(zip);
      cc = await WebAssembly.compile(files.get("/usr/bin/cc"));
    });
    if (window.$had) (cpp ? make($had) : Promise.all([xcc, inCode($had, usesRaylib) && getRaylib()])).catch(() => {}); // it says so once there's something to run
    program = (await list).filter(([path]) => !path.endsWith("/"));
    sources = program.map(([path]) => path).filter(path => /\.c$/i.test(path));
    draws = inCode(program, usesRaylib);
    if (cpp) built = await make(program);
    else await Promise.all([xcc, draws && getRaylib()]);
  } catch (e) {
    clang && clang.terminate();
    note.textContent = `Couldn't load ${cpp ? "C++" : "C"}. Check your internet, then try again.`;
    return void console.error(e);
  }

  const save = (path, text) => files.set(path, encode(text));
  for (const [path, text] of program) save(home + path, text);
  let told = "", code;
  if (cpp) {
    clang.terminate(); // it takes a lot of memory
    ({ code, told } = built);
    if (built.out) files.set("/program.wasm", built.out);
  } else {
    for (const [path, more] of [["/usr/include/unistd.h", cPause], ["/usr/include/math.h", cMath]]) save(path, new TextDecoder().decode(files.get(path)) + more);
    if (draws) for (const path in raylibFiles) save(path, raylibFiles[path]);
    save("/usr/lib/help.c", cHelp(folder));
    code = await runWasm(cc, ["/usr/bin/cc", "-I/usr/include", "-L/usr/lib", "-I" + folder, "--stack-size=1048576", "-e", "__flush", "-o", "/program.wasm", "/usr/lib/help.c", ...draws ? ["/usr/lib/raylib.c"] : [], ...sources.map(path => home + path)], files,
      { print: (_fd, bytes) => { told += new TextDecoder().decode(bytes); } }).catch(e => { console.error(e); return 1; });
  }
  // a program that doesn't put anything on the page gets the console instead of an empty window
  const look = () => parent.postMessage({ type: "text", on: window.onlyText = !document.body.childElementCount }, "*");
  new MutationObserver(look).observe(document.body, { childList: true });
  note.remove();

  const problems = [...told.matchAll(/^(\/.+?)\((\d+)\): (warning: )?(.+)$/gm)].map(([, path, line, warning, text]) => ({ path, line: +line, warning, text: text.replace(/`(.+?)'/g, '"$1"') }));
  const clean = path => path.startsWith(home) ? path.slice(home.length) : "";
  for (const { path, line, text } of problems.filter(p => p.warning && p.text !== "unreachable")) say("warn", `${clean(path)}:${line}: ${text}`);
  if (code || !files.has("/program.wasm")) {
    const errors = problems.filter((p, i, all) => !p.warning && all.findIndex(o => !o.warning && o.path === p.path && o.line === p.line) === i); // one mistake can make a few on the same line
    for (const { path, line, text } of errors.slice(0, 20)) fail(text, clean(path), line);
    if (errors.length) return;
    const lost = /^Cannot open file: (.+)$/m.exec(told)?.[1], links = [...told.matchAll(/^(Unresolved|duplicate symbol): (?:env\.)?(.+)$/gm)].filter(([, , name], i, all) => name !== "__original_main" && all.findIndex(l => l[2] === name) === i);
    for (const [, kind, name] of links) {
      const main = /^(__main_.*|main)$/.test(name);
      fail(kind === "Unresolved" ? main ? "There's no main function." : `The function "${name}" isn't in any of your files.` : `"${main ? "main" : name}" is in there more than once.`);
    }
    if (links.length) return;
    if (!lost) return fail(told.trim() || (cpp ? "Clang" : "xcc") + " stopped before it finished.");
    for (const [path, text] of program) {
      const line = text.split("\n").findIndex(l => /^\s*#\s*include/.test(l) && l.includes(lost));
      if (line >= 0) return fail(`Can't find ${lost}`, path, line + 1);
    }
    return fail(`Can't find ${lost}`);
  }

  const pauses = "Suspending" in WebAssembly, turns = new MessageChannel(), waiting = [], asked = [], game = draws ? raylibGame(pauses) : undefined;
  turns.port1.onmessage = () => waiting.shift()();
  addEventListener("message", e => { if (e.source === parent && e.data?.type === "answer") asked.shift()?.(String(e.data.text)); });
  let began = performance.now(), checked = began, every = 1000;
  const rest = async wait => { const value = await wait; began = checked = performance.now(); return value; };
  try {
    const module = await WebAssembly.compile(watchLoops(files.get("/program.wasm")));
    began = checked = performance.now();
    await runWasm(module, [main], files, {
      print,
      game,
      ask(last) {
        if (!pauses) throw Error("Typing needs a newer browser. Update yours, then try again.");
        last();
        flush();
        const text = held[1];
        held[1] = "";
        return rest(new Promise(done => { asked.push(done); parent.postMessage({ type: "ask", text }, "*"); }));
      },
      page: {
        // looking at the clock is slow, so quick loops only do it once in a while
        turn() {
          const now = performance.now();
          every = now - checked < 2 ? Math.min(every * 2, 1e6) : Math.max(every >> 2, 1);
          checked = now;
          if (now - began < (game?.drawing ? 250 : 12)) return every; // half a picture would flicker
          if (pauses) return rest(new Promise(done => { waiting.push(done); turns.port2.postMessage(0); })).then(() => every);
          if (now - began > 5000) throw Error("This loop ran for too long.");
          return every;
        },
        frame: () => rest(game.frame()),
        wait(ms) {
          if (!pauses) throw Error("sleep needs a newer browser. Update yours, then try again.");
          return rest(new Promise(done => setTimeout(done, ms)));
        },
      },
    });
    finish(1);
    finish(2);
    flush();
  } catch (e) {
    finish(1);
    finish(2);
    const text = String(e.message);
    fail(!(e instanceof WebAssembly.RuntimeError) ? /stack|recursion/i.test(text) ? "A function kept calling itself until it ran out of room." : text
      : /zero/i.test(text) ? "Can't divide by 0." : /bounds/i.test(text) ? "Used memory that isn't there. Check your pointers and arrays." : /stack|recursion/i.test(text) ? "A function kept calling itself until it ran out of room."
      : /null|signature/i.test(text) ? "Used something that's NULL. Check your pointers, and that your files opened." : /unreachable/i.test(text) ? "The program stopped itself." : text);
  }
};
