// Runs .py programs with Pyodide, which is real Python made for browsers. The page comes from pyPage in spy.js

// What runs before the program. It puts a check in every loop so the page never freezes
const before = String.raw`
import ast, asyncio, builtins, os, sys, time, traceback, types, warnings
from importlib.machinery import FileFinder, SourceFileLoader
from time import perf_counter
from pyodide.ffi import can_run_sync, run_sync

class Loops(ast.NodeTransformer):
    def visit_loop(self, loop):
        self.generic_visit(loop)
        check = ast.Expr(ast.Call(ast.Name("__turn__", ast.Load()), [], []))
        loop.body.insert(0, ast.fix_missing_locations(ast.copy_location(check, loop)))
        return loop
    visit_While = visit_For = visit_AsyncFor = visit_loop

def build(code, path):
    return compile(Loops().visit(ast.parse(code, path)), path, "exec", dont_inherit=True)

class Loader(SourceFileLoader):
    def source_to_code(self, code, path, *, _optimize=-1):
        return build(code, path)

# pygame's own ways of waiting freeze the page, so these wait for the browser
def fix_pygame(page):
    os.environ.setdefault("PYGAME_HIDE_SUPPORT_PROMPT", "1")
    warnings.filterwarnings("ignore", "The system font")
    import pygame
    RealClock, real_mode, timers = pygame.time.Clock, pygame.display.set_mode, {}

    class Clock:
        def __init__(self): self.real, self.due = RealClock(), 0
        def __getattr__(self, name): return getattr(self.real, name)
        def tick(self, framerate=0):
            if framerate > 0 and can_run_sync():
                now = perf_counter()
                # a late turn gets made up, but not after a long break
                self.due = self.due + 1 / framerate if now - self.due < .1 else now
                while perf_counter() < self.due - .002: run_sync(page.frame())
                framerate = 0
            return self.real.tick(framerate)
        tick_busy_loop = tick

    # the site has its own fullscreen button, and pygame's would change the size of the game
    def set_mode(size=(0, 0), flags=0, *rest, **more): return real_mode(size, flags & ~pygame.FULLSCREEN, *rest, **more)

    def wait(milliseconds):
        began = perf_counter()
        time.sleep(max(milliseconds, 0) / 1000)
        return round((perf_counter() - began) * 1000)

    def wait_event(timeout=0):
        began = perf_counter()
        while True:
            event = pygame.event.poll()
            if event.type != pygame.NOEVENT or timeout > 0 and perf_counter() - began >= timeout / 1000: return event
            if not can_run_sync(): raise RuntimeError("pygame.event.wait() doesn't work here.")
            run_sync(page.frame())

    def set_timer(event, millis, loops=0):
        if isinstance(event, int): event = pygame.event.Event(event)
        if event.type in timers: timers.pop(event.type).cancel()
        if millis <= 0: return
        def ring(left):
            if left == 1: del timers[event.type]
            else: again(left - 1)
            try: pygame.event.post(event)
            except pygame.error: pass
        def again(left): timers[event.type] = asyncio.get_event_loop().call_later(millis / 1000, ring, left)
        again(loops)

    pygame.time.Clock, pygame.display.set_mode = Clock, set_mode
    pygame.display.toggle_fullscreen = lambda: 1
    pygame.time.wait = pygame.time.delay = wait
    pygame.time.set_timer, pygame.event.wait = set_timer, wait_event

def start(home, main, page):
    count, every = 0, 1
    began = checked = perf_counter()

    def turn():
        # looking at the clock is slow, so quick loops only do it once in a while
        nonlocal count, every, began, checked
        count += 1
        if count < every: return
        now = perf_counter()
        every = min(every * 2, 1000) if now - checked < .002 else max(every // 4, 1)
        count, checked = 0, now
        if now - began < .012: return
        if can_run_sync(): run_sync(page.turn())
        elif page.stuck(): raise RuntimeError("This loop ran for too long.")
        began = checked = perf_counter()

    def ask(prompt="", /):
        sys.stdout.flush()
        if not can_run_sync(): raise RuntimeError("input() doesn't work here.")
        return run_sync(page.ask(str(prompt)))

    def find(folder):
        if folder != home and not folder.startswith(home + "/"): raise ImportError
        return FileFinder(folder, (Loader, [".py"]))

    builtins.__turn__, builtins.input = turn, ask
    path = home + "/" + main
    sys.dont_write_bytecode = True
    sys.path_hooks.insert(0, find)
    sys.path_importer_cache.clear()
    sys.path.insert(0, os.path.dirname(path))
    sys.argv = [path]
    os.chdir(home)
    program = sys.modules["__main__"] = types.ModuleType("__main__")
    program.__file__ = path
    try:
        if page.pygame: fix_pygame(page)
        with open(path, "rb") as file: code = file.read()
        exec(build(code, path), program.__dict__)
        if page.finish: page.finish()
    except SystemExit as e:
        if e.code is not None and not isinstance(e.code, int): print(e.code, file=sys.stderr)
    except BaseException as e:
        if type(e).__name__ == "Terminator" or "The window is closed." in str(e): return # only turtle says these
        lines = "".join(traceback.TracebackException.from_exception(e).format_exception_only()).strip().split("\n")
        text = lines[-1] if isinstance(e, SyntaxError) else lines[0] if isinstance(e, ImportError) else "\n".join(lines)
        at = [(f.filename, f.lineno) for f in traceback.extract_tb(e.__traceback__)]
        if isinstance(e, SyntaxError): at.append((e.filename or "", e.lineno))
        file, line = next(((f[len(home) + 1:], n) for f, n in reversed(at) if f.startswith(home + "/")), ("", None))
        sys.stdout.flush()
        page.fail(text, file, line)
    sys.stdout.flush()
    sys.stderr.flush()
start`;

const runPy = async (main, list) => {
  const from = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/", turtleFrom = "https://cdn.jsdelivr.net/gh/python/cpython@v3.14.2/Lib/turtle.py", home = "/program";
  const page = location.href.split(/[?#]/)[0], base = page.slice(0, page.length - main.split("/").map(encodeURIComponent).join("/").length);
  const address = file => location.protocol === "blob:" ? file : base + file.split("/").map(encodeURIComponent).join("/");
  const note = $loading("Python");

  // the console only keeps 200 lines, so a program that prints nonstop doesn't send them all
  let lines = [], timer;
  const flush = () => {
    clearTimeout(timer);
    timer = 0;
    for (const [type, text] of lines.splice(0)) console[type](text);
  };
  const say = type => text => {
    lines.push([type, text]);
    if (lines.length > 200) lines.shift();
    timer ||= setTimeout(flush, 100);
  };

  if (!("Suspending" in WebAssembly)) return void (note.textContent = "Python needs a newer browser. Update yours, then try again.");
  let py, turtle;
  try {
    py = await loadPyodide({ indexURL: from, stdout: say("log"), stderr: say("warn") });
    if (window.$had) {
      for (const [path, text] of $had) if (/\.py$/i.test(path)) await py.loadPackagesFromImports(text, { messageCallback() {}, errorCallback() {} }).catch(() => {});
      if ($had.some(([path, text]) => /\.py$/i.test(path) && /\bturtle\b/.test(text))) fetch(turtleFrom).catch(() => {});
    }
    list = await list;
    for (const [path, text] of list) {
      py.FS.mkdirTree(`${home}/${path}`.replace(/\/[^/]*$/, ""));
      py.FS.writeFile(`${home}/${path}`, text);
    }
    const { find_imports } = py.pyimport("pyodide.code"), imports = new Set();
    for (const [path, text] of list) if (/\.py$/i.test(path)) {
      await py.loadPackagesFromImports(text, { messageCallback() {}, errorCallback: say("warn") });
      for (const name of find_imports(text)) imports.add(name);
    }
    // the one that comes with Python, unless the program has its own
    if (imports.has("turtle") && !list.some(([path]) => /(^|\/)turtle\.py$/.test(path))) [turtle] = await Promise.all([
      fetch(turtleFrom).then(r => { if (!r.ok) throw Error("turtle.py " + r.status); return r.text(); }),
      new Promise((onload, onerror) => document.head.append(Object.assign(document.createElement("script"), { src: origin + "/turtle.js?start", onload, onerror }))),
    ]);
  } catch (e) {
    note.textContent = "Couldn't load Python. Check your internet, then try again.";
    return void (window.loadPyodide && console.error(e));
  }

  const pygame = "pygame-ce" in py.loadedPackages;
  const canvas = document.createElement("canvas");
  if (turtle) document.body.prepend(canvas);
  if (pygame) {
    canvas.id = "canvas"; // pygame looks for it by this name
    canvas.width = canvas.height = 400;
    document.body.prepend(canvas);
    py.canvas.setCanvas2D(canvas);
  }

  // a program that doesn't draw anything gets the console instead of an empty window
  const look = () => parent.postMessage({ type: "text", on: window.onlyText = !document.body.childElementCount }, "*");
  new MutationObserver(look).observe(document.body, { childList: true });
  note.remove();

  const turns = new MessageChannel(), waiting = [], asked = [];
  turns.port1.onmessage = () => waiting.shift()();
  addEventListener("message", e => { if (e.source === parent && e.data?.type === "answer") asked.shift()?.(String(e.data.text)); });
  let began = 0;
  const load = code => py.runPython(code, { globals: py.toPy({}) });
  const site = {
    pygame,
    finish: false,
    frame: () => new Promise(requestAnimationFrame),
    turn: () => new Promise(done => { waiting.push(done); turns.port2.postMessage(0); }),
    ask: text => new Promise(done => { flush(); asked.push(done); parent.postMessage({ type: "ask", text }, "*"); }),
    stuck() {
      const now = performance.now();
      if (!began) { began = now; setTimeout(() => began = 0); }
      return now - began > 5000;
    },
    fail(message, file, lineno) { flush(); dispatchEvent(new ErrorEvent("error", { message, filename: file && address(file), lineno: lineno ?? 0 })); },
  };
  if (turtle) site.finish = load(turtleCode)(turtle, turtleWindow(canvas), site);
  await load(before).callPromising(home, main, site);
};
