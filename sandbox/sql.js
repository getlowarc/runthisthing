// Runs .sql programs with SQLite, in a worker so a query that never ends can't freeze the page. The page comes from sqlPage in spy.js
const most = 1000; // rows in one table, or a big one takes forever to show

const sqlWorker = async ({ data: [main, list] }) => {
  let sqlite;
  try { sqlite = await loaded; }
  catch { return postMessage({ type: "offline" }); }
  const { capi, wasm } = sqlite, db = new sqlite.oo1.DB(), files = new Map(list), reading = [];
  const fail = (text, file, line) => { throw { text, file, line }; };

  const value = (row, i) => {
    const type = capi.sqlite3_column_type(row, i);
    if (type === capi.SQLITE_NULL) return null;
    if (type === capi.SQLITE_BLOB) {
      const at = capi.sqlite3_column_blob(row, i), size = capi.sqlite3_column_bytes(row, i);
      return "x'" + [...wasm.heap8u().slice(at, at + Math.min(size, 100))].map(b => b.toString(16).padStart(2, "0")).join("") + (size > 100 ? "…" : "") + "'";
    }
    const text = capi.sqlite3_column_text(row, i);
    return type === capi.SQLITE_TEXT ? text.length > 5000 ? text.slice(0, 5000) + "…" : text : [text]; // numbers are in a list, so they can go on the right
  };

  const run = path => {
    const bytes = new TextEncoder().encode(files.get(path)), start = wasm.alloc(bytes.length + 1);
    wasm.heap8u().set(bytes, start);
    wasm.heap8u()[start + bytes.length] = 0;
    const code = new TextDecoder("latin1").decode(bytes); // one letter for each byte, so places in it match SQLite's
    const lineAt = at => code.slice(0, at).split("\n").length;
    const between = /(?:[\s;]|--.*|\/\*[^]*?(?:\*\/|$))*/y;
    reading.push(path);
    for (let at = 0; ;) {
      between.lastIndex = at;
      at += between.exec(code)[0].length;
      if (at >= code.length) break;
      if (code[at] === ".") {
        const command = /.*/y;
        command.lastIndex = at;
        const line = new TextDecoder().decode(bytes.slice(at, at + command.exec(code)[0].length)).trim();
        const [, asked] = /^\.read\s+(.+?);?$/.exec(line) ?? fail(`${line.split(/\s/)[0]} doesn't work here. Only .read does.`, path, lineAt(at));
        const file = asked.replace(/^(["'])(.*)\1$/, "$2").replace(/^\.\//, "");
        if (!files.has(file)) fail(`There's no file called ${file}.`, path, lineAt(at));
        if (reading.includes(file)) fail(`${file} is already being read.`, path, lineAt(at));
        run(file);
        at = command.lastIndex;
        continue;
      }
      const stack = wasm.pstack.pointer;
      let row = 0, next;
      const check = code => {
        if (!code || code === capi.SQLITE_ROW || code === capi.SQLITE_DONE) return code;
        const inside = capi.sqlite3_error_offset(db), text = capi.sqlite3_errmsg(db);
        fail(text[0].toUpperCase() + text.slice(1), path, lineAt(at + Math.max(inside, 0)));
      };
      try {
        const [out, tail] = wasm.pstack.allocPtr(2);
        check(capi.sqlite3_prepare_v2(db, start + at, bytes.length + 1 - at, out, tail));
        row = wasm.peekPtr(out);
        next = wasm.peekPtr(tail) - start;
        const columns = Array.from({ length: capi.sqlite3_column_count(row) }, (_, i) => capi.sqlite3_column_name(row, i)), rows = [];
        let more = false;
        while (check(capi.sqlite3_step(row)) === capi.SQLITE_ROW) {
          if (more = rows.length === most) break;
          rows.push(columns.map((_, i) => value(row, i)));
        }
        if (columns.length) postMessage({ type: "table", columns, rows, more });
      } finally {
        capi.sqlite3_finalize(row);
        wasm.pstack.restore(stack);
      }
      at = next;
    }
    reading.pop();
    wasm.dealloc(start);
  };
  try { run(main); } catch (e) { postMessage({ type: "error", text: e.text ?? String(e), file: e.file, line: e.line }); }
  postMessage({ type: "done" });
};

const runSql = async (main, list) => {
  const page = location.href.split(/[?#]/)[0], base = page.slice(0, page.length - main.split("/").map(encodeURIComponent).join("/").length);
  const add = (name, text = "", to = document.body) => {
    const e = document.createElement(name);
    e.textContent = text;
    to.append(e);
    return e;
  };
  const note = $loading("SQL"), worker = new Worker(origin + "/sql.js?start");
  worker.onmessage = ({ data: { type, columns, rows, more, text, file, line } }) => {
    if (type === "offline") return void (note.textContent = "Couldn't load SQL. Check your internet, then try again.");
    if (type === "done") return document.querySelector("table") ? note.remove() : void (note.textContent = "No results");
    if (type === "error") return void dispatchEvent(new ErrorEvent("error", { message: text, lineno: line, filename: file && (location.protocol === "blob:" ? file : base + file.split("/").map(encodeURIComponent).join("/")) }));
    note.remove();
    const table = add("table"), head = add("tr", "", add("thead", "", table)), body = add("tbody", "", table);
    for (const name of columns) add("th", name, head);
    for (const row of rows) {
      const tr = add("tr", "", body);
      for (const v of row) add("td", v ?? "NULL", tr).className = v === null ? "none" : Array.isArray(v) ? "number" : "";
    }
    if (more || !rows.length) add("p", more ? `First ${most.toLocaleString()} rows` : "No rows");
  };
  worker.postMessage([main, await list]);
};

let loaded;
if (!self.document) {
  loaded = import("https://cdn.jsdelivr.net/npm/@sqlite.org/sqlite-wasm@3.55.0-build1/dist/index.mjs").then(sqlite => sqlite.default());
  loaded.catch(() => {}); // it says so once there's something to run
  onmessage = sqlWorker;
}
