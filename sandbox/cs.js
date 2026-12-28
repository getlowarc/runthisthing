// Runs .cs programs. cs.zip has .NET, its C# compiler, and Runner.dll, which puts them together. It comes from the cs folder, and cs.txt is the license. The page comes from csPage in spy.js
// The same file is the page's half and the worker's half. A program runs in the worker, so one that never ends doesn't freeze anything
const runCs = async (main, list) => {
  const page = location.href.split(/[?#]/)[0], base = page.slice(0, page.length - main.split("/").map(encodeURIComponent).join("/").length);
  const address = file => location.protocol === "blob:" ? file : base + file.split("/").map(encodeURIComponent).join("/");
  const note = $loading("C#"), worker = new Worker(origin + "/cs.js?start"), types = ["", "log", "warn"], held = ["", "", ""];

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
  const finish = to => { if (held[to]) say(types[to], held[to]); held[to] = ""; };
  const heard = {
    ready() {
      parent.postMessage({ type: "text", on: window.onlyText = true }, "*");
      note.remove();
    },
    write(to, text) {
      const all = (held[to] + text).split("\n");
      held[to] = all.pop();
      for (const line of all) say(types[to], line);
      if (held[to].length > 10_000) finish(to);
    },
    ask() {
      flush();
      parent.postMessage({ type: "ask", text: held[1] }, "*");
      held[1] = "";
    },
    clear() { lines = []; held.fill(""); console.clear(); },
    warn(message, path, line) { say("warn", `${path}:${line}: ${message}`); },
    fail(message, path, lineno) { finish(1); flush(); dispatchEvent(new ErrorEvent("error", { message, filename: path && address(path), lineno })); },
    done() { finish(1); finish(2); flush(); worker.terminate(); },
    lost(why) { console.error(why); note.textContent = "Couldn't load C#. Check your internet, then try again."; },
  };
  worker.onmessage = ({ data: [name, ...more] }) => heard[name](...more);
  addEventListener("message", e => { if (e.source === parent && e.data?.type === "answer") worker.postMessage(String(e.data.text)); });
  if (window.$had) worker.postMessage("warm");
  list = await list;
  worker.postMessage([main, ...list.filter(([path]) => path !== main && !path.endsWith("/")).flat()].toSpliced(1, 0, list.find(([path]) => path === main)[1]));
};

if (!self.document) {
  importScripts("/c.js?start"); // for unzip
  let warming = false;
  const tell = (...all) => warming || postMessage(all);
  // the compiler is slow the first time, so it gets a small program nobody sees. It's next to the program's folder, not in it
  const warm = ["../warm.cs", `var all = new List<int> { 3, 1, 2 };
foreach (var n in all.Where(n => n > 1).OrderBy(n => n).Select(n => new Thing($"{n}", n))) Console.WriteLine($"{n.Name} {n}");
class Thing(string name, double size) { public string Name { get; } = name; public override string ToString() => size.ToString("0.0"); }`];
  const start = (async () => {
    const r = await fetch("/cs.zip?start");
    if (!r.ok) throw Error("cs.zip " + r.status);
    const files = await unzip(await r.arrayBuffer());
    const script = name => URL.createObjectURL(new Blob([new TextDecoder().decode(files.get("/" + name)).replaceAll("import.meta.url", JSON.stringify(location.href))], { type: "text/javascript" }));

    // C# has to wait for what someone types without letting go, so the browser holds its place until it comes.
    // Only fd_sync can do that. It's for saving to a real disk, so nothing else here needs it
    const pauses = "Suspending" in WebAssembly, make = WebAssembly.instantiate;
    let answer, started = false, text = "";
    WebAssembly.instantiate = async (wasm, imports) => {
      const files = imports.wasi_snapshot_preview1, sync = files.fd_sync;
      if (pauses) files.fd_sync = new WebAssembly.Suspending(async fd => {
        if (!answer) return sync(fd);
        const at = exports.stackSave(), wait = answer;
        answer = undefined;
        text = await wait;
        exports.stackRestore(at);
        return 0;
      });
      const exports = { ...(await make(wasm, imports)).exports };
      if (pauses) for (const name of ["mono_wasm_invoke_jsexport", "mono_background_exec", "mono_wasm_execute_timer"]) {
        const plain = exports[name], held = WebAssembly.promising(plain);
        exports[name] = (...all) => started ? void held(...all).catch(ended) : plain(...all);
      }
      return { exports };
    };
    const ended = e => { if (e?.name !== "ExitStatus") tell("fail", String(e.message ?? e), "", 0); tell("done"); };
    // .NET writes pages about this one, then quits without a word to us
    console.error = text => { if (/StackOverflowException/.test(text)) ended(Error("StackOverflowException: A method kept calling itself until it ran out of room.")); };
    const typed = [];
    Object.assign(self, {
      csWrite: (to, text) => tell("write", to, text),
      csAsk() {
        if (!pauses) throw Error("Typing needs a newer browser. Update yours, then try again.");
        tell("ask");
        answer = new Promise(done => typed.push(done));
      },
      csAnswer: () => text,
      csClear: () => tell("clear"),
      csWarn: (...all) => tell("warn", ...all),
      csFail: (...all) => tell("fail", ...all),
      csReady: () => tell("ready"),
      csDone: () => tell("done"),
    });

    const names = [...files.keys()].filter(name => name.endsWith(".dll")).map(name => name.slice(1));
    self.dotnetSidecar = true; // or .NET thinks this worker is one of its own, and waits forever
    const { dotnet } = await import(script("dotnet.js"));
    const first = /^System\.(Private\.CoreLib|Runtime\.InteropServices\.JavaScript)\.dll$/, all = (...names) => names.map(name => ({ name, virtualPath: name }));
    const { getAssemblyExports } = await dotnet.withResourceLoader((type, name) => name.endsWith(".js") ? script(name)
      : Promise.resolve(new Response(files.get("/" + name), { headers: { "content-type": name.endsWith(".wasm") ? "application/wasm" : "application/octet-stream" } }))).withConfig({
      mainAssemblyName: "Runner", globalizationMode: "sharded", applicationCulture: "en-US", debugLevel: 0,
      resources: {
        jsModuleRuntime: all("dotnet.runtime.js"), jsModuleNative: all("dotnet.native.js"), wasmNative: all("dotnet.native.wasm"), icu: all("icudt_EFIGS.dat"),
        coreAssembly: all(...names.filter(name => first.test(name))), assembly: all(...names.filter(name => !first.test(name))),
      },
    }).create();
    const { RunThisThing: { Runner } } = await getAssemblyExports("Runner");
    const libraries = names.filter(name => !/^(Runner|Microsoft\.CodeAnalysis.*)\.dll$/.test(name)).map(name => name.slice(0, -4)).concat("Runner");
    return all => {
      if (all === "warm") {
        warming = true;
        try { Runner.Start(libraries, warm); } finally { warming = false; }
        return;
      }
      onmessage = ({ data }) => typed.shift()?.(data);
      started = true;
      try { Runner.Start(libraries, all); }
      catch (e) { ended(e); }
    };
  })();
  onmessage = ({ data }) => start.then(run => run(data), e => tell("lost", String(e?.stack ?? e)));
}
