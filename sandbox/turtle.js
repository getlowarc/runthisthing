// Python's own turtle draws in a desktop window with tkinter. This gives it a canvas with the same commands

const turtleWindow = canvas => {
  const pen = canvas.getContext("2d"), sharp = devicePixelRatio || 1, items = new Map(), colors = new Map();
  let last = 0, w = 0, h = 0, left = 0, top = 0, back = "#ffffff", waiting;

  // names that browsers don't have. Turtle also takes "light blue" with the space
  const other = { navyblue: "#000080", violetred: "#d02090", lightgoldenrod: "#eedd82", lightslateblue: "#8470ff" };
  const hex = (...rgb) => "#" + rgb.map(n => Math.round(n).toString(16).padStart(2, "0")).join("");
  const read = text => {
    const [a, b] = ["#000000", "#ffffff"].map(start => { pen.fillStyle = start; pen.fillStyle = text; return pen.fillStyle; });
    return a === b && a[0] === "#" ? a : undefined;
  };
  const color = name => {
    const key = String(name).toLowerCase().replace(/\s/g, "");
    if (!colors.has(key)) {
      const [, base, number] = /^([a-z]+)(\d+)$/.exec(key) ?? [];
      let found = read(other[key] ?? key);
      if (!found && /^gr[ae]y$/.test(base) && number <= 100) found = hex(...Array(3).fill(number * 2.55));
      else if (!found && number >= 1 && number <= 4) {
        const from = read(other[base] ?? base);
        if (from) found = hex(...[1, 3, 5].map(i => parseInt(from.slice(i, i + 2), 16) * [1, .932, .804, .545][number - 1]));
      }
      colors.set(key, found);
    }
    return colors.get(key);
  };

  const place = ({ at, lines, size, anchor, wide }) => {
    const height = lines.length * size * 1.2;
    return [at[0] - (anchor === "se" ? wide : anchor === "s" ? wide / 2 : 0), at[1] - height, wide, height];
  };
  const trace = item => {
    if (item.path) return item.path;
    const path = item.path = new Path2D(), { type, at } = item;
    for (let i = 0; i < at.length; i += 2) path.lineTo(at[i], at[i + 1]);
    if (type === "polygon") path.closePath();
    return path;
  };
  const draw = () => {
    waiting = 0;
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    pen.fillStyle = back;
    pen.fillRect(0, 0, w, h);
    pen.translate(-left, -top);
    pen.lineJoin = pen.lineCap = "round";
    for (const item of items.values()) {
      const { type, fill, outline, width } = item;
      if (type === "text") {
        const [x, y] = place(item);
        pen.font = item.font;
        pen.fillStyle = fill ?? "#000000";
        item.lines.forEach((line, i) => pen.fillText(line, x, y + item.size * (1.2 * i + .95)));
      } else if (type === "polygon" && (fill || outline)) {
        const path = trace(item);
        if (fill) { pen.fillStyle = fill; pen.fill(path); }
        if (outline && width > 0) { pen.strokeStyle = outline; pen.lineWidth = width; pen.stroke(path); }
      } else if (type === "line" && fill && width > 0) {
        pen.strokeStyle = fill;
        pen.lineWidth = width;
        pen.stroke(trace(item));
      }
    }
  };
  const change = () => { waiting ||= requestAnimationFrame(draw); };

  return {
    color,
    add(type, at) { items.set(++last, { type, at, width: 1 }); change(); return last; },
    text(at, text, anchor, fill, name, size, style) {
      const item = { type: "text", at, lines: text.split("\n"), size, anchor, fill: color(fill), font: `${style} ${size}px "${name.replaceAll('"', "")}", sans-serif` };
      pen.font = item.font;
      item.wide = Math.max(...item.lines.map(line => pen.measureText(line).width));
      items.set(++last, item);
      change();
      return last;
    },
    box(id) { const [x, y, wide, height] = place(items.get(id)); return [x, y, x + wide, y + height]; },
    move(id, at) { const item = items.get(id); if (item) { item.at = at; item.path = null; change(); } },
    at: id => items.get(id)?.at ?? [],
    set(id, name, value) { const item = items.get(id); if (item) { item[name] = name === "width" ? value : color(value); change(); } },
    lift(id) { const item = items.get(id); if (item) { items.delete(id); items.set(id, item); change(); } },
    lower(id) {
      const item = items.get(id), rest = [...items].filter(([i]) => i !== id);
      if (!item) return;
      items.clear();
      for (const [i, it] of [[id, item], ...rest]) items.set(i, it);
      change();
    },
    remove(id) { id === "all" ? items.clear() : items.delete(id); change(); },
    type: id => items.get(id)?.type,
    all: () => [...items.keys()],
    back(name) { back = color(name) ?? back; change(); },
    /** Puts this spot in the middle of the window */
    view(x, y) { left = x - w / 2; top = y - h / 2; change(); },
    corner: () => [left, top],
    size: () => [w, h],
    resize(wide, high) {
      const x = left + w / 2, y = top + h / 2;
      w = Math.min(Math.max(Math.round(wide), 1), 4000);
      h = Math.min(Math.max(Math.round(high), 1), 4000);
      canvas.width = w * sharp;
      canvas.height = h * sharp;
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      left = x - w / 2;
      top = y - h / 2;
      draw();
    },
    /** Every shape under a spot, top one first. A little extra room makes them easier to tap */
    under(x, y) {
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.lineWidth = 10;
      return [...items].filter(([, item]) => {
        if (item.type !== "polygon") return;
        const path = trace(item);
        return pen.isPointInPath(path, x + left, y + top) || pen.isPointInStroke(path, x + left, y + top);
      }).map(([id]) => id).reverse();
    },
    listen(tell, wants) {
      const spot = e => { const box = canvas.getBoundingClientRect(); return [e.clientX - box.x, e.clientY - box.y]; };
      let down;
      canvas.style.touchAction = "none";
      canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); tell("press", ...spot(e), down = e.button + 1); };
      canvas.onpointermove = e => tell("move", ...spot(e), down ?? 0);
      canvas.onpointerup = canvas.onpointercancel = e => { if (down) tell("release", ...spot(e), down); down = undefined; };
      canvas.oncontextmenu = e => e.preventDefault();
      const names = { " ": "space", Enter: "Return", Backspace: "BackSpace", PageUp: "Prior", PageDown: "Next", CapsLock: "Caps_Lock",
        "!": "exclam", '"': "quotedbl", "#": "numbersign", $: "dollar", "%": "percent", "&": "ampersand", "'": "apostrophe", "(": "parenleft", ")": "parenright", "*": "asterisk",
        "+": "plus", ",": "comma", "-": "minus", ".": "period", "/": "slash", ":": "colon", ";": "semicolon", "<": "less", "=": "equal", ">": "greater", "?": "question", "@": "at",
        "[": "bracketleft", "\\": "backslash", "]": "bracketright", "^": "asciicircum", _: "underscore", "`": "grave", "{": "braceleft", "|": "bar", "}": "braceright", "~": "asciitilde" };
      const key = type => e => {
        let name = names[e.key] ?? e.key.replace(/^Arrow/, "");
        if (/^(Shift|Control|Alt)$/.test(name)) name += e.location === 2 ? "_R" : "_L";
        if (wants(name) && !e.ctrlKey && !e.metaKey) e.preventDefault(); // so arrows don't scroll
        tell(type, 0, 0, name);
      };
      addEventListener("keydown", key("KeyPress"));
      addEventListener("keyup", key("KeyRelease"));
    },
  };
};

const turtleCode = String.raw`
import heapq, itertools, sys, time, types
from array import array
from time import perf_counter
from pyodide.ffi import can_run_sync, create_proxy, run_sync, to_js

def load(source, win, page):
    events, timers, binds, count = [], [], {}, itertools.count()
    closed = grabbed = moving = False
    shown = 0

    class TclError(Exception): pass
    TclError.__module__, TclError.__qualname__ = "turtle", "TclError"

    def got(kind, x, y, what):
        # holding a key down or moving the mouse shouldn't pile up
        if events and events[-1][0] == kind and (kind == "move" or kind == "KeyPress" and events[-1][3] == what): events.pop()
        events.append((kind, x, y, what))

    def tell(on, event, *names):
        for name in names:
            if found := binds.get((on, name)):
                for run in list(found): run(event)
                return

    def handle(kind, x, y, what):
        nonlocal grabbed, moving
        event = types.SimpleNamespace(x=x, y=y, num=what, keysym=what)
        if kind[0] == "K": return tell(None, event, f"<{kind}-{what}>", f"<{kind}>")
        if kind == "press":
            bound = {on for on, name in binds}
            grabbed = next((id for id in win.under(x, y) if id in bound), False)
            if grabbed: tell(grabbed, event, f"<Button-{what}>")
            tell(None, event, f"<Button-{what}>", "<Button>")
        elif kind == "move":
            if moving: return
            moving = True
            try:
                if grabbed and what: tell(grabbed, event, f"<Button{what}-Motion>")
                tell(None, event, *([f"<B{what}-Motion>", f"<Button{what}-Motion>"] if what else []), "<Motion>")
            finally: moving = False
        else:
            on, grabbed = grabbed, False
            if on: tell(on, event, f"<Button{what}-ButtonRelease>")
            tell(None, event, f"<ButtonRelease-{what}>", f"<Button{what}-ButtonRelease>", "<ButtonRelease>")

    def check():
        if closed: raise TclError("The window is closed.")

    def pump():
        check()
        now = perf_counter()
        while timers and timers[0][0] <= now and not closed: heapq.heappop(timers)[2]()
        while events and not closed: handle(*events.pop(0))

    def wait_frame():
        if can_run_sync(): run_sync(page.frame())

    def keep_going(n=0):
        while not closed:
            pump()
            wait_frame()

    def numbers(coords):
        if len(coords) == 1: coords = coords[0]
        return to_js(array("d", coords))

    class Canvas:
        def __init__(self, master=None, width=600, height=600, canvwidth=400, canvheight=300, **more):
            self.tk, self.canvwidth, self.canvheight, self.bg = self, canvwidth, canvheight, "white"
        mainloop = staticmethod(keep_going)
        def reset(self, canvwidth=None, canvheight=None, bg=None):
            self.canvwidth, self.canvheight = canvwidth or self.canvwidth, canvheight or self.canvheight
            self.config(bg=bg or self.bg, scrollregion=(0, 0, 0, 0))
        def config(self, bg=None, scrollregion=None, **more):
            check()
            if bg:
                self.bg = bg
                win.back(bg)
            if scrollregion: win.view((scrollregion[0] + scrollregion[2]) / 2, (scrollregion[1] + scrollregion[3]) / 2)
        configure = config
        def cget(self, name): return self.bg if name == "bg" else win.size()[name == "height"]
        def create(self, kind, coords, look):
            check()
            item = win.add(kind, numbers(coords))
            self.itemconfigure(item, **look)
            return item
        def create_polygon(self, *coords, **look): return self.create("polygon", coords, look)
        def create_line(self, *coords, **look): return self.create("line", coords, look)
        def create_image(self, *coords, **look): return self.create("image", coords, {})
        def create_text(self, x, y, text="", anchor="sw", fill="black", font=("Arial", 8, "normal"), **more):
            check()
            if isinstance(font, str): font = (font,)
            name, size, *style = *font, *("Arial", 8)[len(font):]
            # text is in points, unless it's below 0
            size = float(size) * 4 / 3 if float(size) > 0 else -float(size)
            style = " ".join(s for s in ("italic", "bold") if s in " ".join(map(str, style)))
            return win.text(numbers((x, y)), str(text), anchor, fill, str(name), size, style)
        def bbox(self, item): return tuple(win.box(item))
        def coords(self, item, *coords):
            check()
            if not coords: return list(win.at(item))
            win.move(item, numbers(coords))
        def itemconfigure(self, item, **look):
            for name in look.keys() & {"fill", "outline", "width"}: win.set(item, name, look[name])
        itemconfig = itemconfigure
        def tag_raise(self, item): win.lift(item)
        def tag_lower(self, item): win.lower(item)
        def delete(self, *items):
            check()
            for item in items:
                win.remove(item)
                for key in [key for key in binds if key[0] is not None and item in (key[0], "all")]: del binds[key]
        def type(self, item): return win.type(item)
        def find_all(self): return tuple(win.all())
        def canvasx(self, x): return x + win.corner()[0]
        def canvasy(self, y): return y + win.corner()[1]
        def winfo_rgb(self, color):
            found = win.color(color)
            if not found: raise TclError(f'unknown color name "{color}"')
            return tuple(int(found[i:i + 2], 16) * 257 for i in (1, 3, 5))
        def winfo_width(self): return win.size()[0]
        def winfo_height(self): return win.size()[1]
        def focus_force(self): pass
        def update(self): pump()
        def after(self, ms, run=None, *given):
            if run is None: return time.sleep(ms / 1000)
            heapq.heappush(timers, (perf_counter() + ms / 1000, next(count), lambda: run(*given)))
        def after_idle(self, run, *given): self.after(0, run, *given)
        def tag_bind(self, item, name, run, add=None):
            binds[item, name] = binds.get((item, name), []) + [run] if add else [run]
        def tag_unbind(self, item, name, run=None): binds.pop((item, name), None)
        def bind(self, name, run, add=None): self.tag_bind(None, name, run, add)
        def unbind(self, name, run=None): self.tag_unbind(None, name)

    class Root:
        def setupcanvas(self, width, height, canvwidth, canvheight): self.canvas = Canvas(None, 0, 0, canvwidth, canvheight)
        def _getcanvas(self): return self.canvas
        def title(self, text): pass
        def ondestroy(self, run): pass
        def win_width(self): return 1200
        def win_height(self): return 800
        def set_geometry(self, width, height, startx, starty):
            check()
            win.resize(width, height)
        def destroy(self):
            nonlocal closed
            closed = True

    def question(text):
        sys.stdout.flush()
        return run_sync(page.ask(str(text).rstrip() + " "))

    def ask_number(title, text, initialvalue=None, minvalue=None, maxvalue=None, **more):
        while True:
            answer = question(text)
            if not answer.strip(): return initialvalue
            try: number = float(answer)
            except ValueError:
                print("That's not a number.")
                continue
            if minvalue is not None and number < minvalue: print(f"It has to be at least {minvalue}.")
            elif maxvalue is not None and number > maxvalue: print(f"It can't be more than {maxvalue}.")
            else: return number

    class Picture:
        def __init__(self, file="", **more):
            if file: raise TclError(f"Turtle can't use pictures like {file} here yet.")
        def blank(self): pass

    # turtle only gets these while it loads, so a program that imports tkinter still hears it's not here
    tk = types.ModuleType("tkinter")
    tk.__dict__.update(TclError=TclError, Canvas=Canvas, Tk=Root, Frame=object, PhotoImage=Picture, ROUND="round", HORIZONTAL="horizontal", SUNKEN="sunken")
    tk.simpledialog = types.SimpleNamespace(askstring=lambda title, text, **more: question(text), askfloat=ask_number)
    turtle = types.ModuleType("turtle")
    turtle.__file__ = "turtle.py"
    sys.modules.update(tkinter=tk, turtle=turtle)
    try: exec(compile(source, "turtle.py", "exec"), turtle.__dict__)
    finally: del sys.modules["tkinter"]
    turtle.ScrolledCanvas, turtle._Root = Canvas, Root

    # games call update() as fast as they can, so it waits for the screen
    real_update = turtle.TurtleScreen.update
    def update(self):
        nonlocal shown
        real_update(self)
        if perf_counter() - shown < .014: wait_frame()
        shown = perf_counter()
    update.__doc__ = real_update.__doc__
    turtle.TurtleScreen.update = update

    win.resize(600, 600)
    win.listen(create_proxy(got), create_proxy(lambda key: any((None, f"<{kind}-{key}>") in binds for kind in ("KeyPress", "KeyRelease"))))
    # keys and clicks keep working after the last line, even without done()
    return lambda: turtle.Turtle._screen and keep_going()
load`;
