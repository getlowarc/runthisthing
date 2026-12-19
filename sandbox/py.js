// Runs .py programs with Pyodide, which is real Python made for browsers. The page comes from pyPage in spy.js

// What runs before the program. It puts a check in every loop so the page never freezes
const before = String.raw`
import ast, builtins, os, sys, traceback, types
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
        with open(path, "rb") as file: code = file.read()
        exec(build(code, path), program.__dict__)
    except SystemExit as e:
        if e.code is not None and not isinstance(e.code, int): print(e.code, file=sys.stderr)
    except BaseException as e:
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
  const from = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/", home = "/program";
  const page = location.href.split(/[?#]/)[0], base = page.slice(0, page.length - main.split("/").map(encodeURIComponent).join("/").length);
  const address = file => location.protocol === "blob:" ? file : base + file.split("/").map(encodeURIComponent).join("/");
  const note = document.body.appendChild(document.createElement("p"));
  note.textContent = "Loading Python";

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
  let py;
  try {
    py = await loadPyodide({ indexURL: from, stdout: say("log"), stderr: say("warn") });
    for (const [path, text] of list) {
      py.FS.mkdirTree(`${home}/${path}`.replace(/\/[^/]*$/, ""));
      py.FS.writeFile(`${home}/${path}`, text);
    }
    for (const [path, text] of list) if (/\.py$/i.test(path)) await py.loadPackagesFromImports(text, { messageCallback() {}, errorCallback: say("warn") });
  } catch (e) {
    note.textContent = "Couldn't load Python. Check your internet, then try again.";
    return void (window.loadPyodide && console.error(e));
  }

  // a program that doesn't draw anything gets the console instead of an empty window
  const look = () => parent.postMessage({ type: "text", on: window.onlyText = !document.body.childElementCount }, "*");
  new MutationObserver(look).observe(document.body, { childList: true });
  note.remove();

  const turns = new MessageChannel(), waiting = [], asked = [];
  turns.port1.onmessage = () => waiting.shift()();
  addEventListener("message", e => { if (e.source === parent && e.data?.type === "answer") asked.shift()?.(String(e.data.text)); });
  let began = 0;
  await py.runPython(before, { globals: py.toPy({}) }).callPromising(home, main, {
    turn: () => new Promise(done => { waiting.push(done); turns.port2.postMessage(0); }),
    ask: text => new Promise(done => { flush(); asked.push(done); parent.postMessage({ type: "ask", text }, "*"); }),
    stuck() {
      const now = performance.now();
      if (!began) { began = now; setTimeout(() => began = 0); }
      return now - began > 5000;
    },
    fail(message, file, lineno) { flush(); dispatchEvent(new ErrorEvent("error", { message, filename: file && address(file), lineno: lineno ?? 0 })); },
  });
};
