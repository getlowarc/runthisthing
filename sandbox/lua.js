// Runs .lua programs with wasmoon, which is real Lua 5.4 made for browsers. LÖVE's drawing and game parts are made here. The page comes from luaPage in spy.js

// What runs before the program. A loop that never ends gets stopped instead of freezing the page
const luaBefore = String.raw`
local page, root, dir, first = __js, __root, __dir, __main
-- finding one of the page's functions is slow, so it only happens once
local js = setmetatable({}, { __index = function(all, name) all[name] = page[name] return all[name] end })
__js, __root, __dir, __main = nil
local quit = {}
local function check() if js.stuck() then error("This loop ran for too long.", 2) end end
package.path = dir .. "/?.lua;" .. dir .. "/?/init.lua"
-- file names start from the main file's folder, like they would on a computer
local function place(path) return type(path) == "string" and path:sub(1, 1) ~= "/" and dir .. "/" .. path or path end
for _, name in ipairs({ "open", "lines" }) do local real = io[name] io[name] = function(path, ...) return real(place(path), ...) end end
for _, name in ipairs({ "loadfile", "dofile" }) do local real = _G[name] _G[name] = function(path, ...) return real(place(path), ...) end end

local held = ""
local function out(text)
  held = held .. text
  for line in held:gmatch("(.-)\n") do js.say(line) end
  held = held:match("[^\n]*$")
end
local function flush() if held ~= "" then js.say(held) held = "" end end
function print(...)
  local t = table.pack(...)
  for i = 1, t.n do t[i] = tostring(t[i]) end
  out(table.concat(t, "\t", 1, t.n) .. "\n")
end
function io.write(...) for _, v in ipairs({...}) do out(tostring(v)) end return io.stdout end
function io.read(how)
  if not coroutine.isyieldable() then error("io.read() doesn't work here.", 2) end
  local prompt = held
  held = ""
  local line = coroutine.yield(prompt)
  how = tostring(how or "l"):gsub("^%*", "")
  if how:sub(1, 1) == "n" then return tonumber(line) end
  return how:sub(1, 1) == "L" and line .. "\n" or line
end
function os.exit() error(quit, 0) end

local function report(e)
  flush()
  if e == quit then return end
  local text = tostring(e):gsub(":?\n.*", "")
  local file, line, rest = text:match("^" .. root:gsub("%p", "%%%0") .. "/(.-):(%d+): (.*)")
  if file then js.fail(rest, file, tonumber(line)) else js.fail(text) end
end

-- LÖVE
local g, color, bg, lineWidth, pointSize, dt, fps = {}, { 1, 1, 1, 1 }, { 0, 0, 0, 1 }, 1, 1, 0, 0
love = { graphics = g, keyboard = {}, mouse = {}, timer = {}, math = {}, window = {}, event = {}, system = {} }
function love.getVersion() return 11, 5, 0, "Mysterious Mysteries" end
local function rgba(r, gr, b, a)
  if type(r) == "table" then return r[1] or 0, r[2] or 0, r[3] or 0, r[4] or 1 end
  return r or 0, gr or 0, b or 0, a or 1
end
local function flat(...) if type((...)) == "table" then return table.unpack((...)) end return ... end
function g.setColor(...) color = { rgba(...) } js.color(table.unpack(color)) end
function g.getColor() return table.unpack(color) end
function g.setBackgroundColor(...) bg = { rgba(...) } end
function g.getBackgroundColor() return table.unpack(bg) end
function g.clear(...) if select("#", ...) == 0 then js.clear(table.unpack(bg)) else js.clear(rgba(...)) end end
function g.rectangle(mode, x, y, w, h, rx, ry) js.rect(mode, x, y, w, h, rx or 0, ry or rx or 0) end
function g.circle(mode, x, y, r) js.ellipse(mode, x, y, r, r) end
function g.ellipse(mode, x, y, rx, ry) js.ellipse(mode, x, y, rx, ry or rx) end
function g.arc(mode, kind, ...)
  if type(kind) == "number" then return js.arc(mode, "pie", kind, ...) end
  js.arc(mode, kind, ...)
end
function g.line(...) js.line(flat(...)) end
function g.polygon(mode, ...) js.polygon(mode, flat(...)) end
function g.points(...) js.points(pointSize, flat(...)) end
function g.setLineWidth(w) lineWidth = w js.lineWidth(w) end
function g.getLineWidth() return lineWidth end
function g.setPointSize(s) pointSize = s end
function g.getPointSize() return pointSize end
local Font = {}
Font.__index = Font
function Font:getWidth(text) return js.textWidth(self.size, tostring(text)) end
function Font:getHeight() return math.floor(self.size * 1.2 + .5) end
function Font:getLineHeight() return 1 end
function g.newFont(a, b) return setmetatable({ size = type(a) == "number" and a or b or 12 }, Font) end
local font = g.newFont(12)
function g.setFont(f) font = f end
function g.getFont() return font end
function g.setNewFont(...) font = g.newFont(...) return font end
local function words(text)
  if type(text) ~= "table" then return tostring(text) end
  local all = {}
  for _, part in ipairs(text) do if type(part) ~= "table" then all[#all + 1] = tostring(part) end end
  return table.concat(all)
end
function g.print(text, x, y, r, sx, sy, ox, oy) js.print(font.size, words(text), x or 0, y or 0, r or 0, sx or 1, sy or sx or 1, ox or 0, oy or 0) end
function g.printf(text, x, y, limit, align, r, sx, sy, ox, oy) js.printf(font.size, words(text), x or 0, y or 0, limit or math.huge, align or "left", r or 0, sx or 1, sy or sx or 1, ox or 0, oy or 0) end
for _, name in ipairs({ "push", "pop", "translate", "rotate", "scale", "shear", "origin" }) do g[name] = js[name] end
function g.getWidth() return js.width() end
function g.getHeight() return js.height() end
function g.getDimensions() return js.width(), js.height() end

local function any(test)
  return function(...)
    for i = 1, select("#", ...) do if test((select(i, ...))) then return true end end
    return false
  end
end
love.keyboard.isDown = any(js.down)
love.keyboard.isScancodeDown = any(js.scan)
love.keyboard.setKeyRepeat = js.repeats
love.mouse.isDown = any(js.button)
function love.mouse.getPosition() return js.mouseX(), js.mouseY() end
function love.mouse.getX() return js.mouseX() end
function love.mouse.getY() return js.mouseY() end
love.mouse.setVisible = js.cursor
function love.timer.getTime() return js.now() end
function love.timer.getDelta() return dt end
function love.timer.getFPS() return fps end
love.math.random, love.math.setRandomSeed = math.random, math.randomseed
function love.window.setMode(w, h) js.size(w, h) return true end
function love.window.getMode() return js.width(), js.height(), {} end
function love.window.setTitle() end
function love.window.getDesktopDimensions() return js.width(), js.height() end
function love.event.quit() error(quit, 0) end
function love.system.getOS() return "Web" end

-- conf.lua picks the size, like in LÖVE
local width, height = 800, 600
local conf = loadfile("conf.lua")
if conf and pcall(conf) and love.conf then
  local t = { window = { width = width, height = height, title = "" }, modules = {}, audio = {} }
  if pcall(love.conf, t) then width, height = t.window.width or width, t.window.height or height end
end

local main, problem = loadfile(root .. "/" .. first)
-- io.lines with no file reads what you type
local lines = io.lines
function io.lines(path, ...) if path == nil then return io.read end return lines(path, ...) end
local running
function __step(answer)
  if not main then report(problem) return "" end
  running = running or coroutine.create(function() debug.sethook(check, "", 10000) return main() end)
  local ok, e = coroutine.resume(running, answer)
  if not ok then report(e) return "" end
  if coroutine.status(running) == "suspended" then return "?" .. tostring(e) end
  flush()
  for _, name in ipairs({ "load", "update", "draw", "keypressed", "mousepressed", "textinput" }) do
    if love[name] then return width .. "x" .. height end
  end
  return ""
end

-- the page calls these for each frame and anything you do. false means it stopped
local function run(f, ...)
  debug.sethook(check, "", 10000)
  local ok, e = pcall(f, ...)
  flush()
  if not ok then report(e) end
  return ok
end
function __fire(name, ...) return not love[name] or run(love[name], ...) end
function __frame(step)
  dt, fps = step, step > 0 and math.floor(.9 * fps + .1 / step + .5) or fps
  return run(function()
    if love.update then love.update(step) end
    g.origin()
    g.clear()
    if love.draw then love.draw() end
  end)
end
`;

const runLua = async (main, list) => {
  const from = "https://cdn.jsdelivr.net/npm/wasmoon@1.16.0/dist/", root = "/program";
  const page = location.href.split(/[?#]/)[0], base = page.slice(0, page.length - main.split("/").map(encodeURIComponent).join("/").length);
  const address = file => location.protocol === "blob:" ? file : base + file.split("/").map(encodeURIComponent).join("/");
  const note = $loading("Lua");

  // the console only keeps 200 lines, so a program that prints nonstop doesn't send them all
  let lines = [], timer;
  const flush = () => {
    clearTimeout(timer);
    timer = 0;
    for (const text of lines.splice(0)) console.log(text);
  };
  const say = text => {
    lines.push(text);
    if (lines.length > 200) lines.shift();
    timer ||= setTimeout(flush, 100);
  };

  let lua;
  try {
    const factory = new wasmoon.LuaFactory(from + "glue.wasm");
    await factory.getLuaModule();
    for (const [path, text] of await list) await factory.mountFile(`${root}/${path}`, text);
    lua = await factory.createEngine({ injectObjects: false });
  } catch (e) {
    note.textContent = "Couldn't load Lua. Check your internet, then try again.";
    return void (window.wasmoon && console.error(e));
  }
  note.remove();

  // a program that doesn't draw anything gets the console instead of an empty window
  const look = () => parent.postMessage({ type: "text", on: window.onlyText = !document.body.childElementCount }, "*");
  look();

  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d"), turns = [];
  let began = 0, style = "#fff", width = 1, keys = new Set(), scans = new Set(), buttons = new Set(), mouse = [0, 0], repeats = false;
  const rgba = (r, g, b, a) => `rgb(${[r, g, b].map(n => Math.max(0, Math.min(1, n)) * 255).join(" ")} / ${Math.max(0, Math.min(1, a))})`;
  const draw = (mode, path) => { pen.beginPath(); path(); mode === "fill" ? pen.fill() : pen.stroke(); };
  const points = (p, close) => { pen.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) pen.lineTo(p[i], p[i + 1]); if (close) pen.closePath(); };
  const fontOf = size => size + "px sans-serif";
  const lines_ = text => String(text).split("\n");
  const wrap = (text, limit) => lines_(text).flatMap(para => {
    const out = [];
    let line = "";
    for (const word of para.split(" ")) {
      const next = line ? line + " " + word : word;
      if (line && pen.measureText(next).width > limit) { out.push(line); line = word; } else line = next;
    }
    return [...out, line];
  });
  const writing = (size, x, y, r, sx, sy, ox, oy, put) => {
    pen.save();
    pen.font = fontOf(size);
    pen.textBaseline = "top";
    pen.translate(x, y);
    pen.rotate(r);
    pen.scale(sx, sy);
    pen.translate(-ox, -oy);
    put(Math.round(size * 1.2));
    pen.restore();
  };
  const js = {
    stuck: () => performance.now() - began > 5000,
    say,
    fail(message, file, lineno) { flush(); dispatchEvent(new ErrorEvent("error", { message, filename: file && address(file), lineno: lineno ?? 0 })); },
    color: (...c) => { pen.fillStyle = pen.strokeStyle = style = rgba(...c); },
    clear(...c) {
      pen.save();
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, canvas.width, canvas.height);
      pen.fillStyle = rgba(...c);
      pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.restore();
    },
    rect: (mode, x, y, w, h, rx, ry) => draw(mode, () => rx > 0 || ry > 0 ? pen.roundRect(x, y, w, h, Math.min(rx, ry, Math.abs(w) / 2, Math.abs(h) / 2)) : pen.rect(x, y, w, h)),
    ellipse: (mode, x, y, rx, ry) => draw(mode, () => pen.ellipse(x, y, Math.abs(rx), Math.abs(ry), 0, 0, 2 * Math.PI)),
    arc: (mode, kind, x, y, r, a1, a2) => draw(mode, () => {
      if (kind === "pie") pen.moveTo(x, y);
      pen.arc(x, y, Math.abs(r), a1, a2, a2 < a1);
      if (kind !== "open") pen.closePath();
    }),
    line: (...p) => draw("line", () => points(p)),
    polygon: (mode, ...p) => draw(mode, () => points(p, true)),
    points: (size, ...p) => { for (let i = 0; i < p.length; i += 2) pen.fillRect(p[i] - size / 2, p[i + 1] - size / 2, size, size); },
    lineWidth: w => { pen.lineWidth = width = w; },
    textWidth: (size, text) => { pen.font = fontOf(size); return Math.max(...lines_(text).map(l => Math.ceil(pen.measureText(l).width))); },
    print: (size, text, x, y, ...more) => writing(size, x, y, ...more, high => lines_(text).forEach((l, i) => pen.fillText(l, 0, i * high))),
    printf: (size, text, x, y, limit, align, ...more) => writing(size, x, y, ...more, high => wrap(text, limit).forEach((l, i) => {
      const room = Number.isFinite(limit) ? limit - pen.measureText(l).width : 0;
      pen.fillText(l, align === "center" ? room / 2 : align === "right" ? room : 0, i * high);
    })),
    push: () => turns.push(pen.getTransform()),
    pop: () => turns.length && pen.setTransform(turns.pop()),
    translate: (x, y) => pen.translate(x, y),
    rotate: a => pen.rotate(a),
    scale: (sx, sy = sx) => pen.scale(sx, sy),
    shear: (kx, ky) => pen.transform(1, ky, kx, 1, 0, 0),
    origin: () => { pen.setTransform(1, 0, 0, 1, 0, 0); turns.length = 0; },
    width: () => canvas.width,
    height: () => canvas.height,
    size(w, h) {
      [canvas.width, canvas.height] = [w, h];
      pen.fillStyle = pen.strokeStyle = style;
      pen.lineWidth = width;
    },
    down: key => keys.has(key),
    scan: key => scans.has(key),
    button: b => buttons.has(b),
    repeats: on => { repeats = !!on; },
    mouseX: () => mouse[0],
    mouseY: () => mouse[1],
    cursor: on => { canvas.style.cursor = on === false ? "none" : ""; },
    now: () => performance.now() / 1000,
  };
  lua.global.set("__js", js);
  lua.global.set("__root", root);
  lua.global.set("__dir", (root + "/" + main).replace(/\/[^/]*$/, ""));
  lua.global.set("__main", main);
  await lua.doString(luaBefore);
  const step = lua.global.get("__step"), fire = lua.global.get("__fire"), frame = lua.global.get("__frame");

  const asked = [];
  addEventListener("message", e => { if (e.source === parent && e.data?.type === "answer") asked.shift()?.(String(e.data.text)); });
  let answer, got;
  for (;;) {
    began = performance.now();
    got = step(answer);
    if (!got.startsWith("?")) break;
    flush();
    answer = await new Promise(done => { asked.push(done); parent.postMessage({ type: "ask", text: got.slice(1) }, "*"); });
  }
  flush();
  if (!got) return;

  // a LÖVE game
  let going = true;
  const call = (...a) => { if (!going) return; began = performance.now(); going = fire(...a); };
  js.size(...got.split("x").map(Number));
  canvas.tabIndex = 0;
  document.body.prepend(canvas);
  look();
  const named = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", " ": "space", Enter: "return", Escape: "escape", Backspace: "backspace", Tab: "tab", Delete: "delete", Home: "home", End: "end", PageUp: "pageup", PageDown: "pagedown", Insert: "insert", CapsLock: "capslock" };
  const sides = { Shift: "shift", Control: "ctrl", Alt: "alt", Meta: "gui" };
  const scanOf = e => /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : /^Digit\d$/.test(e.code) ? e.code[5] : undefined;
  const keyOf = e => sides[e.key] ? (e.location === 2 ? "r" : "l") + sides[e.key] : named[e.key] ?? scanOf(e) ?? e.key.toLowerCase();
  addEventListener("keydown", e => {
    const key = keyOf(e), scan = scanOf(e) ?? key;
    if (named[e.key] || e.key === "/" || e.key === "'") e.preventDefault(); // or the page scrolls, or Firefox starts searching
    keys.add(key);
    scans.add(scan);
    if (!e.repeat || repeats) call("keypressed", key, scan, e.repeat);
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) call("textinput", e.key);
  });
  addEventListener("keyup", e => { const key = keyOf(e); keys.delete(key); scans.delete(scanOf(e) ?? key); call("keyreleased", key, scanOf(e) ?? key); });
  addEventListener("blur", () => { keys.clear(); scans.clear(); buttons.clear(); });
  const at = e => {
    const box = canvas.getBoundingClientRect();
    return [(e.clientX - box.left) * canvas.width / box.width, (e.clientY - box.top) * canvas.height / box.height];
  };
  const buttonOf = e => [1, 3, 2][e.button] ?? e.button + 1;
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    canvas.focus();
    mouse = at(e);
    buttons.add(buttonOf(e));
    call("mousepressed", ...mouse, buttonOf(e), e.pointerType === "touch", 1);
  };
  canvas.onpointerup = canvas.onpointercancel = e => { mouse = at(e); buttons.delete(buttonOf(e)); call("mousereleased", ...mouse, buttonOf(e), e.pointerType === "touch", 1); };
  canvas.onpointermove = e => { const [x, y] = at(e), [dx, dy] = [x - mouse[0], y - mouse[1]]; mouse = [x, y]; call("mousemoved", x, y, dx, dy, e.pointerType === "touch"); };
  canvas.oncontextmenu = e => e.preventDefault();
  canvas.addEventListener("wheel", e => { e.preventDefault(); call("wheelmoved", -Math.sign(e.deltaX), -Math.sign(e.deltaY)); }, { passive: false });
  canvas.style.touchAction = "none";
  canvas.style.outline = "none";
  canvas.focus();

  call("load", lua.global.get("arg") ?? undefined);
  let last = 0;
  const tick = now => {
    if (!going) return;
    began = performance.now();
    going = frame(last ? (now - last) / 1000 : 0);
    last = now;
    if (going) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
