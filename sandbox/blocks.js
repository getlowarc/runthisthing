// The blocks, and how they turn into PJS. The editor and running programs both use this, so they always match

// What a .pjs file has that blocks can use, and every name it makes. Names starting with a capital are for new, which blocks don't have
const readCode = (code, parser) => {
  const names = [], functions = [], events = [], imports = [], tree = parser.parse(code), text = n => code.slice(n.from, n.to);
  const isFunction = n => /^(Function(Declaration|Expression)|ArrowFunction)$/.test(n?.name);
  const add = (name, f) => {
    if (/^(draw|(mouse|key)(Clicked|Dragged|Moved|Pressed|Released|Scrolled|Over|Out|Typed))$/.test(name)) return void events.push(name);
    if (/^[A-Z]/.test(name) || functions.some(o => o.name.toLowerCase() === name.toLowerCase())) return;
    const params = [], body = f.lastChild;
    for (let n = (f.getChild("ParamList") ?? f).firstChild; n; n = n.nextSibling) if (n.name === "VariableDefinition" || /Pattern$/.test(n.name)) params.push(n.name === "VariableDefinition" ? text(n) : "input");
    let back = f.name === "ArrowFunction" && body.name !== "Block";
    tree.iterate({ from: body.from, to: body.to, enter: ({ node: n }) => {
      if (n.from >= body.from && isFunction(n)) return false;
      if (n.name === "ReturnStatement" && n.firstChild.nextSibling && n.firstChild.nextSibling.name !== ";") back = true;
    } });
    functions.push({ name, params, back });
  };
  for (let n = tree.topNode.firstChild; n; n = n.nextSibling) {
    if (n.name === "ImportDeclaration" && !n.getChild("from") && n.getChild("String")) imports.push(text(n.getChild("String")).slice(1, -1));
    if (/^(Function|Class)Declaration$/.test(n.name) && n.getChild("VariableDefinition")) {
      const name = text(n.getChild("VariableDefinition"));
      names.push(name);
      if (isFunction(n)) add(name, n);
    }
    const set = n.name === "ExpressionStatement" && n.getChild("AssignmentExpression");
    if (set && set.firstChild.name === "VariableName" && isFunction(set.lastChild)) add(text(set.firstChild), set.lastChild);
    if (n.name !== "VariableDeclaration") continue;
    tree.iterate({ from: n.from, to: n.to, enter: ({ node: v }) => {
      if (isFunction(v)) return false;
      if (v.name !== "VariableDefinition") return;
      names.push(text(v));
      const f = v.nextSibling?.name === "Equals" && v.nextSibling.nextSibling;
      if (v.parent.name === "VariableDeclaration" && isFunction(f)) add(text(v), f);
    } });
  }
  return { names, functions, events, imports };
};

// find is how a .pjs file finds what it imports
globalThis.setUpBlocks = (Blockly, js, Order, parser, find) => {
  // a color. The editor is what opens the picker
  class Color extends Blockly.Field {
    SERIALIZABLE = true;
    constructor(value) { super(Blockly.Field.SKIP_SETUP); this.setValue(value); }
    static fromJson(options) { return new this(options.color); }
    doClassValidation_(value) { return /^#[\da-f]{6}$/i.test(value) ? value.toLowerCase() : null; }
    initView() { this.createBorderRect_(); this.borderRect_.classList.add("block-color"); }
    updateSize_() { this.size_ = new Blockly.utils.Size(28, 20); }
    render_() {
      this.updateSize_();
      for (const [name, value] of Object.entries({ width: 28, height: 20, rx: 4, ry: 4 })) this.borderRect_.setAttribute(name, value);
      this.borderRect_.style.fill = this.getValue();
    }
    getText_() { return this.getValue(); }
    showEditor_() { Color.open?.(this); }
  }
  Blockly.fieldRegistry.register("field_color", Color);

  // another file. It keeps a name that isn't there anymore, so you can see what's missing
  class File extends Blockly.FieldDropdown {
    static fromJson() { return new this(() => []); }
    getOptions() {
      const now = this.getValue(), all = (File.list?.() ?? []).map(path => [path, path]);
      return all.some(o => o[1] === now) ? all : [now ? [now, now] : ["pick a file", ""], ...all];
    }
    doClassValidation_(value) { return String(value); }
  }
  Blockly.fieldRegistry.register("field_file", File);

  const keys = [["any key", ""], ["space", "32"], ["up arrow", "UP"], ["down arrow", "DOWN"], ["left arrow", "LEFT"], ["right arrow", "RIGHT"], ["enter", "ENTER"],
    ..."abcdefghijklmnopqrstuvwxyz0123456789".split("").map(k => [k, String(k.toUpperCase().charCodeAt(0))])];

  const list = { type: "field_variable", name: "LIST", variable: "list", variableTypes: ["list"], defaultType: "list" };
  const lists = (type, message0, ...args0) => ({ ...draw(type, message0, ...args0), style: "lists" });
  const any = name => ({ type: "input_value", name });
  const key = { type: "field_dropdown", name: "KEY", options: keys };

  const loops = ["repeat", "repeat_while", "count", "list_each"];

  // the words on each block. %1 is where the first number, color or list goes
  const number = name => ({ type: "input_value", name, check: "Number" });
  const event = (type, message0, ...args0) => ({ type, message0, args0, nextStatement: null, style: "events" });
  const draw = (type, message0, ...args0) => ({ type, message0, args0, inputsInline: true, previousStatement: null, nextStatement: null, style: "draw" });
  const color = value => ({ type: "field_color", name: "COLOR", color: value });
  const math = (type, message0, ...args0) => ({ type, message0, args0, inputsInline: true, output: "Number", style: "math" });
  const yes = name => ({ type: "input_value", name, check: "Boolean" });
  const inside = (name = "DO") => ({ type: "input_statement", name });
  const control = (type, message0, ...args0) => ({ ...draw(type, message0, ...args0), style: "control" });
  const input = (type, message0, output, ...args0) => ({ type, message0, args0, output, style: "input" });
  Blockly.defineBlocksWithJsonArray([
    event("when_start", "when it starts"),
    event("when_frame", "every frame"),
    event("when_key", "when %1 is pressed", key),
    event("when_click", "when clicked"),
    event("when_key_up", "when %1 is let go", key),
    event("when_mouse_up", "when the mouse is let go"),

    draw("draw_background", "background %1", color("#ffffff")),
    draw("draw_rect", "rectangle x %1 y %2 width %3 height %4", ...["X", "Y", "W", "H"].map(number)),
    draw("draw_ellipse", "ellipse x %1 y %2 width %3 height %4", ...["X", "Y", "W", "H"].map(number)),
    draw("draw_triangle", "triangle x %1 y %2 x %3 y %4 x %5 y %6", ...["X1", "Y1", "X2", "Y2", "X3", "Y3"].map(number)),
    draw("draw_line", "line from x %1 y %2 to x %3 y %4", ...["X1", "Y1", "X2", "Y2"].map(number)),
    draw("draw_text", "text %1 x %2 y %3 size %4", { type: "input_value", name: "TEXT" }, ...["X", "Y", "SIZE"].map(number)),
    draw("draw_fill", "fill %1", color("#0078ff")),
    draw("draw_outline", "outline %1 thickness %2", color("#000000"), number("SIZE")),
    draw("draw_no_outline", "no outline"),
    draw("draw_round_rect", "rounded rectangle x %1 y %2 width %3 height %4 corners %5", ...["X", "Y", "W", "H", "R"].map(number)),
    draw("draw_arc", "arc x %1 y %2 width %3 height %4 from %5 to %6", ...["X", "Y", "W", "H", "A", "B"].map(number)),
    draw("draw_see_through", "%1 %2 opacity %3", { type: "field_dropdown", name: "DO", options: [["fill", "fill"], ["outline", "stroke"]] }, color("#0078ff"), number("OPACITY")),
    draw("draw_numbers", "%1 red %2 green %3 blue %4", { type: "field_dropdown", name: "DO", options: [["fill", "fill"], ["outline", "stroke"], ["background", "background"]] }, ...["R", "G", "B"].map(number)),
    draw("draw_align", "align text %1", { type: "field_dropdown", name: "TO", options: [["center", "CENTER"], ["left", "LEFT"], ["right", "RIGHT"]] }),
    draw("draw_at", "move to x %1 y %2 turn %3 size %4 % %5 %6", ...["X", "Y", "TURN", "SIZE"].map(number), { type: "input_dummy" }, inside()),

    control("if", "if %1 %2", yes("IF"), inside()),
    control("if_else", "if %1 %2 else %3", yes("IF"), inside(), inside("ELSE")),
    control("repeat", "repeat %1 times %2 %3", number("TIMES"), { type: "input_dummy" }, inside()),
    control("repeat_while", "repeat while %1 %2", yes("IF"), inside()),
    control("count", "count %1 with %2 from %3 to %4 %5 %6", { type: "field_dropdown", name: "WAY", options: [["up", "+"], ["down", "-"]] }, { type: "field_variable", name: "VAR", variable: "number" }, number("A"), number("B"), { type: "input_dummy" }, inside()),
    { type: "stop", message0: "stop this loop", previousStatement: null, style: "control", extensions: ["controls_flow_in_loop_check"] },

    input("mouse_x", "mouse x", "Number"),
    input("mouse_y", "mouse y", "Number"),
    input("mouse_down", "mouse is down", "Boolean"),
    input("key_down", "%1 is down", "Boolean", key),
    input("mouse_moved", "mouse moved %1", "Number", { type: "field_dropdown", name: "WAY", options: [["x", "X"], ["y", "Y"]] }),
    input("timer", "timer", "Number"),
    { ...draw("timer_reset", "reset timer"), style: "input" },

    lists("list_set", "set %1 to %2", list, { ...any("TO"), check: "Array" }),
    lists("list_add", "add %1 to %2", any("ITEM"), list),
    { type: "list_get", message0: "item %1 of %2", args0: [number("AT"), list], inputsInline: true, output: null, style: "lists" },
    lists("list_change", "set item %1 of %2 to %3", number("AT"), list, any("TO")),
    lists("list_remove", "remove item %1 of %2", number("AT"), list),
    { type: "list_length", message0: "length of %1", args0: [list], output: "Number", style: "lists" },
    lists("list_each", "for each %1 in %2 %3 %4", { type: "field_variable", name: "VAR", variable: "item" }, list, { type: "input_dummy" }, inside()),

    { type: "import", message0: "import %1", args0: [{ type: "field_file", name: "FILE" }], style: "functions" },

    { ...draw("print", "print %1", { type: "input_value", name: "TEXT" }), style: "console" },

    { type: "words", message0: "%1", args0: [{ type: "field_input", name: "TEXT", text: "" }], output: "String", style: "words" },
    { type: "join", message0: "join %1 %2", args0: ["A", "B"].map(name => ({ type: "input_value", name })), inputsInline: true, output: "String", style: "words" },
    { ...math("words_length", "length of %1", any("TEXT")), style: "words" },
    { ...math("words_letter", "letter %1 of %2", number("AT"), any("TEXT")), output: "String", style: "words" },
    { ...math("words_contain", "%1 contains %2", any("TEXT"), any("PART")), output: "Boolean", style: "words" },
    math("number", "%1", { type: "field_number", name: "NUM", value: 0 }),
    math("math", "%1 %2 %3", number("A"), { type: "field_dropdown", name: "OP", options: [["+", "+"], ["-", "-"], ["×", "*"], ["÷", "/"]] }, number("B")),
    math("math_do", "%1 %2", { type: "field_dropdown", name: "DO", options: [["round", "round"], ["round down", "floor"], ["round up", "ceil"], ["square root of", "sqrt"], ["absolute value of", "abs"], ["sin", "sin"], ["cos", "cos"]] }, number("A")),
    math("remainder", "remainder of %1 ÷ %2", number("A"), number("B")),
    math("keep", "keep %1 between %2 and %3", ...["A", "B", "C"].map(number)),
    math("distance", "distance from x %1 y %2 to x %3 y %4", ...["X1", "Y1", "X2", "Y2"].map(number)),
    math("random", "random from %1 to %2", number("A"), number("B")),
    { ...math("compare", "%1 %2 %3", { type: "input_value", name: "A" }, { type: "field_dropdown", name: "OP", options: [["=", "==="], ["≠", "!=="], ["<", "<"], [">", ">"], ["≤", "<="], ["≥", ">="]] }, { type: "input_value", name: "B" }), output: "Boolean" },
    { ...math("and_or", "%1 %2 %3", yes("A"), { type: "field_dropdown", name: "OP", options: [["and", "&&"], ["or", "||"]] }, yes("B")), output: "Boolean" },
    { ...math("not", "not %1", yes("A")), output: "Boolean" },
  ]);
  // making variables, functions and new lists comes with Blockly. These are the names our own code uses
  js.INDENT = "    ";
  js.addReservedWords("background,rect,ellipse,triangle,line,textSize,text,fill,stroke,strokeWeight,noStroke,round,floor,ceil,sqrt,abs,sin,cos,constrain,dist,random,println,mouseX,mouseY,mouseIsPressed,keyIsPressed,keyCode,keys,UP,DOWN,LEFT,RIGHT,ENTER,draw,keyPressed,keyReleased,mouseClicked,mouseReleased,arc,textAlign,CENTER,translate,rotate,scale,pushMatrix,popMatrix,pmouseX,pmouseY,millis,timerStart,String,i");

  const value = (block, name) => js.valueToCode(block, name, Order.NONE) || "0";
  const call = (name, ...inputs) => block => `${name}(${inputs.map(i => value(block, i)).join(", ")});\n`;
  const get = (name, ...inputs) => block => [`${name}(${inputs.map(i => value(block, i)).join(", ")})`, Order.FUNCTION_CALL];
  const rgb = block => [1, 3, 5].map(i => parseInt(block.getFieldValue("COLOR").slice(i, i + 2), 16)).join(", ");
  const listOf = block => js.getVariableName(block.getFieldValue("LIST"));
  // blocks count from 1 and code counts from 0. While it runs, $at says which block asked for one that isn't there
  let running, resets, held, since;
  const at = block => {
    if (running) return `$at(${value(block, "AT")}, ${listOf(block)}, ${JSON.stringify(block.id)}, ${JSON.stringify(running)})`;
    const n = js.valueToCode(block, "AT", Order.BITWISE_SHIFT) || "0";
    return /^\d+$/.test(n) ? `${n - 1}` : n + " - 1";
  };
  /** a / by, or worked out already when it's only a number */
  const part = (block, name, by) => { const n = js.valueToCode(block, name, Order.DIVISION) || "0"; return isNaN(n) ? `${n} / ${by}` : String(+(n / by).toFixed(2)); };
  // a number can go where the words do
  const wordsOf = (block, name) => { const text = js.valueToCode(block, name, Order.NONE) || '""'; return text[0] === '"' && block.getInputTargetBlock(name)?.type !== "join" ? text : `String(${text})`; };
  const test = (block, name = "IF", order = Order.NONE) => js.valueToCode(block, name, order) || "false";
  const both = (block, order, empty) => [`${js.valueToCode(block, "A", order) || empty} ${block.getFieldValue("OP")} ${js.valueToCode(block, "B", order) || empty}`, order];
  const orders = { "+": Order.ADDITION, "-": Order.SUBTRACTION, "*": Order.MULTIPLICATION, "/": Order.DIVISION };
  Object.assign(js.forBlock, {
    draw_background: block => `background(${rgb(block)});\n`,
    draw_rect: call("rect", "X", "Y", "W", "H"),
    draw_ellipse: call("ellipse", "X", "Y", "W", "H"),
    draw_triangle: call("triangle", "X1", "Y1", "X2", "Y2", "X3", "Y3"),
    draw_line: call("line", "X1", "Y1", "X2", "Y2"),
    draw_text: block => `textSize(${value(block, "SIZE")});\ntext(${value(block, "TEXT")}, ${value(block, "X")}, ${value(block, "Y")});\n`,
    draw_fill: block => `fill(${rgb(block)});\n`,
    draw_outline: block => `stroke(${rgb(block)});\nstrokeWeight(${value(block, "SIZE")});\n`,
    draw_no_outline: () => "noStroke();\n",
    draw_round_rect: call("rect", "X", "Y", "W", "H", "R"),
    draw_arc: call("arc", "X", "Y", "W", "H", "A", "B"),
    draw_see_through: block => `${block.getFieldValue("DO")}(${rgb(block)}, ${part(block, "OPACITY", 100 / 255)});\n`,
    draw_numbers: block => call(block.getFieldValue("DO"), "R", "G", "B")(block),
    draw_align: block => `textAlign(${block.getFieldValue("TO")});\n`,
    draw_at: block => {
      const turn = value(block, "TURN"), size = part(block, "SIZE", 100);
      return `pushMatrix();\ntranslate(${value(block, "X")}, ${value(block, "Y")});\n${turn === "0" ? "" : `rotate(${turn});\n`}${size === "1" ? "" : `scale(${size});\n`}${js.statementToCode(block, "DO")}popMatrix();\n`;
    },
    words_length: block => [wordsOf(block, "TEXT") + ".length", Order.MEMBER],
    words_letter: block => {
      const n = js.valueToCode(block, "AT", Order.BITWISE_SHIFT) || "0";
      return [`${wordsOf(block, "TEXT")}.charAt(${/^\d+$/.test(n) ? n - 1 : n + " - 1"})`, Order.FUNCTION_CALL];
    },
    words_contain: block => [`${wordsOf(block, "TEXT")}.includes(${js.valueToCode(block, "PART", Order.NONE) || '""'})`, Order.FUNCTION_CALL],
    words: block => [JSON.stringify(block.getFieldValue("TEXT")), Order.ATOMIC],
    join: block => {
      const isWords = name => block.getInputTargetBlock(name)?.outputConnection.getCheck()?.includes("String");
      const [a, b] = ["A", "B"].map(name => js.valueToCode(block, name, Order.MULTIPLICATION) || '""'); // so sums get ( ) and add up first
      return [`${isWords("A") || isWords("B") ? "" : '"" + '}${a} + ${b}`, Order.ADDITION];
    },
    number: block => { const n = +block.getFieldValue("NUM"); return [String(n), n < 0 ? Order.UNARY_NEGATION : Order.ATOMIC]; },
    math: block => both(block, orders[block.getFieldValue("OP")], "0"),
    compare: block => both(block, /==$/.test(block.getFieldValue("OP")) ? Order.EQUALITY : Order.RELATIONAL, "0"),
    and_or: block => both(block, block.getFieldValue("OP") === "&&" ? Order.LOGICAL_AND : Order.LOGICAL_OR, "false"),
    not: block => ["!" + test(block, "A", Order.LOGICAL_NOT), Order.LOGICAL_NOT],
    if: block => `if (${test(block)}) {\n${js.statementToCode(block, "DO")}}\n`,
    if_else: block => `if (${test(block)}) {\n${js.statementToCode(block, "DO")}} else {\n${js.statementToCode(block, "ELSE")}}\n`,
    repeat: block => {
      const times = value(block, "TIMES"); // counting down only works it out once, which matters for random
      return `for (${/^\d+$/.test(times) ? `let i = 0; i < ${times}; i++` : `let i = ${times}; i > 0; i--`}) {\n${js.statementToCode(block, "DO")}}\n`;
    },
    repeat_while: block => `while (${test(block)}) {\n${js.statementToCode(block, "DO")}}\n`,
    count: block => {
      const name = js.getVariableName(block.getFieldValue("VAR")), way = block.getFieldValue("WAY");
      let end = value(block, "B"), before = "";
      if (end.includes("(")) { // only works it out once, which matters for random
        const last = js.nameDB_.getDistinctName("end", "VARIABLE");
        [before, end] = [`let ${last} = ${end};\n`, last];
      }
      return `${before}for (${name} = ${value(block, "A")}; ${name} ${way === "+" ? "<=" : ">="} ${end}; ${name}${way}${way}) {\n${js.statementToCode(block, "DO")}}\n`;
    },
    stop: block => {
      let code = "break;\n";
      for (let b = block; b = b.getSurroundParent();) {
        if (loops.includes(b.type)) return code;
        if (b.type === "draw_at") code = "popMatrix();\n" + code; // or the rest would stay moved
      }
      return "";
    },
    mouse_x: () => ["mouseX", Order.ATOMIC],
    mouse_y: () => ["mouseY", Order.ATOMIC],
    mouse_down: () => ["mouseIsPressed", Order.ATOMIC],
    key_down: block => { const key = block.getFieldValue("KEY"); return key ? [`${held}[${key}]`, Order.MEMBER] : ["keyIsPressed", Order.ATOMIC]; },
    mouse_moved: block => { const way = block.getFieldValue("WAY"); return [`mouse${way} - pmouse${way}`, Order.SUBTRACTION]; },
    timer: () => [resets ? `(millis() - ${since}) / 1000` : "millis() / 1000", Order.DIVISION],
    timer_reset: () => since + " = millis();\n",
    print: block => `println(${js.valueToCode(block, "TEXT", Order.NONE) || '""'});\n`,
    math_do: block => get(block.getFieldValue("DO"), "A")(block),
    remainder: block => [`${js.valueToCode(block, "A", Order.MODULUS) || "0"} % ${js.valueToCode(block, "B", Order.MODULUS) || "0"}`, Order.MODULUS],
    keep: get("constrain", "A", "B", "C"),
    distance: get("dist", "X1", "Y1", "X2", "Y2"),
    // whole numbers, and it can be either end
    random: block => {
      const [a, b] = ["A", "B"].map(i => js.valueToCode(block, i, Order.ADDITION) || "0");
      return [`floor(random(${a}, ${/^-?\d+$/.test(b) ? +b + 1 : b + " + 1"}))`, Order.FUNCTION_CALL];
    },
    list_set: block => `${listOf(block)} = ${js.valueToCode(block, "TO", Order.NONE) || "[]"};\n`,
    list_add: block => `${listOf(block)}.push(${value(block, "ITEM")});\n`,
    list_get: block => [`${listOf(block)}[${at(block)}]`, Order.MEMBER],
    list_change: block => `${listOf(block)}[${at(block)}] = ${value(block, "TO")};\n`,
    list_remove: block => `${listOf(block)}.splice(${at(block)}, 1);\n`,
    list_length: block => [listOf(block) + ".length", Order.MEMBER],
    // goes through a copy, so adding or removing on the way doesn't skip any
    list_each: block => `for (${js.getVariableName(block.getFieldValue("VAR"))} of ${listOf(block)}.slice()) {\n${js.statementToCode(block, "DO")}}\n`,
    math_change: block => `${js.getVariableName(block.getFieldValue("VAR"))} += ${value(block, "DELTA")};\n`,
  });

  const isFunction = b => /^procedures_def/.test(b.type);
  // which block the next line came from. toCode takes these back out
  const marks = /^\s*\/\/(\d+)'(.*)'$/;
  const makeFunction = block => {
    const name = js.getProcedureName(block.getFieldValue("NAME")), inputs = block.getVarModels().map(v => js.getVariableName(v.getId()));
    const back = block.getInput("RETURN") ? `${js.injectId(js.STATEMENT_PREFIX, block)}    return ${value(block, "RETURN")};\n` : "";
    return `let ${name} = function(${inputs.join(", ")}) {\n${js.statementToCode(block, "STACK")}${back}};\n`;
  };

  /** The PJS for some workspaces, which all share their names, and which block each line came from. Blocks that aren't under an event don't do anything */
  const toCode = (all, run, code) => {
    js.init(all[0].workspace);
    js.nameDB_.reset();
    const taken = new Set(code.flatMap(c => c.names)), theirs = code.flatMap(c => c.functions), events = new Set(code.flatMap(c => c.events));
    js.nameDB_.db.set("PROCEDURE", new Map(theirs.map(f => [f.name.toLowerCase(), f.name])));
    for (const f of theirs) js.nameDB_.dbReverse.add(f.name);
    for (const { workspace } of all) {
      js.nameDB_.setVariableMap(workspace.getVariableMap());
      js.nameDB_.populateVariables(workspace);
      js.nameDB_.populateProcedures(workspace);
    }
    for (const name of taken) js.nameDB_.dbReverse.add(name); // after our variables, since those are shared
    [held, since] = ["keys", "timerStart"].map(name => taken.has(name) ? "_" + name : name);
    resets = all.some(a => a.workspace.getBlocksByType("timer_reset").length);
    const inside = (block, spaces = "    ") => js.prefixLines(js.blockToCode(block.getNextBlock()) || "", spaces);
    const when = (name, body) => {
      if (!body || !events.has(name)) return body && `${name} = function() {\n${body}};\n`;
      const first = js.nameDB_.getDistinctName(name, "VARIABLE"); // the .pjs file has one too, so both run
      return `let ${first} = ${name};\n${name} = function() {\n    ${first}();\n${body}};\n`;
    };
    const names = new Set(), lists = new Set(), missing = new Set(), functions = [];
    const body = { when_start: "", when_frame: "", when_click: "", when_mouse_up: "", when_key: "", when_key_up: "" };

    all.forEach(({ path, workspace }, i) => {
      running = run && path;
      js.nameDB_.setVariableMap(workspace.getVariableMap());
      js.STATEMENT_PREFIX = `//${i}%1\n`;
      const every = workspace.getAllBlocks(true), top = workspace.getTopBlocks(true);
      // a function's inputs aren't variables anywhere else
      const isInput = b => { const root = b.getRootBlock(); return isFunction(root) && root.getVarModels().some(v => v.getId() === b.getFieldValue("VAR")); };
      for (const b of every) {
        if (/^(variables_|math_change|list_each|count)/.test(b.type) && !isInput(b)) names.add(js.getVariableName(b.getFieldValue("VAR")));
        if (b.getField("LIST")) lists.add(listOf(b));
      }
      for (const b of top) if (b.type === "import" && !all.some(a => a.path === b.getFieldValue("FILE"))) missing.add(b.getFieldValue("FILE"));
      functions.push(...top.filter(isFunction).map(makeFunction));
      for (const type in body) for (const b of top.filter(b => b.type === type)) {
        const key = b.getFieldValue("KEY");
        body[type] += key ? `    if (keyCode === ${key}) {\n${inside(b, "        ")}    }\n` : inside(b, type === "when_start" ? "" : undefined);
      }
    });

    let { when_key: pressed, when_key_up: released } = body;
    const holds = [...functions, ...Object.values(body)].some(code => code.includes(held + "[")); // keeps track of what's down
    if (holds) [pressed, released] = [`    ${held}[keyCode] = true;\n${pressed}`, `    ${held}[keyCode] = false;\n${released}`];

    // let and not var, or a variable called width would change the real one
    const isOurs = name => !taken.has(name), root = all.at(-1).path?.includes("/") ? "/" : "";
    const text = [
      [...names].filter(name => isOurs(name) && !lists.has(name)).map(name => `let ${name} = 0;\n`).join("") + [...lists].filter(isOurs).map(name => `let ${name} = [];\n`).join("") + (holds ? `let ${held} = {};\n` : "") + (resets ? `let ${since} = 0;\n` : ""),
      [...missing].filter(Boolean).map(path => `import ${JSON.stringify(root + path.replace(/[%#]/g, encodeURIComponent))};\n`).join(""),
      ...functions, body.when_start, when("draw", body.when_frame), when("keyPressed", pressed), when("keyReleased", released), when("mouseClicked", body.when_click), when("mouseReleased", body.when_mouse_up),
    ].filter(Boolean).join("\n");
    js.STATEMENT_PREFIX = null;
    const lines = [], blocks = [];
    let block;
    for (const line of text.split("\n")) {
      const [, i, id] = marks.exec(line) ?? [];
      if (id) block = { file: all[i].path, id };
      else { lines.push(line); blocks.push(block); }
    }
    return { code: lines.join("\n"), blocks };
  };

  /** A file and everything it imports, with the file itself last. bad hears about what's wrong */
  const gather = (files, main, bad = () => {}) => {
    const seen = new Set(), all = [];
    const add = path => {
      seen.add(path);
      if (!/\.blocks$/i.test(path)) {
        const code = readCode(files.get(path), parser);
        for (const to of code.imports.map(to => find(files, to, path))) if (to && !/\.blocks$/i.test(to) && !seen.has(to)) add(to);
        return void all.push({ path, code, functions: code.functions.map(f => ({ ...f, path })) });
      }
      let json, imports, functions;
      try {
        json = JSON.parse(files.get(path) || "{}");
        const top = json.blocks?.blocks ?? [];
        imports = top.filter(b => b.type === "import" && b.fields?.FILE);
        functions = top.filter(isFunction).map(b => ({ id: b.id, name: b.fields.NAME, params: (b.extraState?.params ?? []).map(p => p.name), back: b.type === "procedures_defreturn", path }));
      } catch { return bad(`${path} has a mistake in it.`, path); }
      for (const { id, fields: { FILE } } of imports) {
        if (!files.has(FILE)) bad(`There's no file called ${FILE}.`, path, id);
        else if (!seen.has(FILE)) add(FILE);
      }
      all.push({ path, json, functions });
    };
    add(main);
    return all;
  };

  /** Catches a file up on functions that changed in the files it imports */
  const catchUp = (json, functions) => {
    const same = (a, b) => Blockly.Names.equals(a, b), own = (json.blocks?.blocks ?? []).filter(isFunction).map(b => b.fields.NAME);
    const look = o => {
      if (!o || typeof o !== "object") return;
      if (/^procedures_call/.test(o.type) && o.extraState) {
        const { id, name, params: old = [] } = o.extraState;
        const f = functions.find(f => id && f.id === id) ?? (own.some(n => same(n, name)) ? undefined : functions.find(f => same(f.name, name)));
        if (f) {
          const now = f.params, inputs = o.inputs ?? {};
          const kept = now.map((p, i) => { const at = old.indexOf(p); return at < 0 && i < old.length && !now.includes(old[i]) ? i : at; }); // a renamed input stays where it was
          if (now.join("\n") !== old.join("\n")) o.inputs = Object.fromEntries(now.map((_, i) => ["ARG" + i, inputs["ARG" + kept[i]] ?? { shadow: { type: "number", fields: { NUM: 0 } } }]));
          o.extraState = { name: f.name, params: now, id: f.id };
        }
      }
      Object.values(o).forEach(look);
    };
    look(json);
    return json;
  };

  /** One program out of a file and everything it imports. When it's not running, it leaves out what's wrong */
  const build = (files, main, run) => {
    const bad = (message, file, block) => { if (run || file === main && !block) throw Object.assign(new Error(message), { file, block }); };
    const all = [], found = gather(files, main, bad), functions = found.flatMap(f => f.functions);
    const code = found.filter(f => f.code), ours = functions.filter(f => f.id);
    ours.forEach((f, i) => {
      const other = [...ours.slice(0, i), ...functions.filter(o => !o.id)].find(o => o.path !== f.path && Blockly.Names.equals(o.name, f.name));
      if (other) bad(`There's already a function called ${f.name} in ${other.path}.`, f.path, f.id);
      const at = code.find(c => c.code.names.includes(f.name));
      if (at) bad(`There's already something called ${f.name} in ${at.path}.`, f.path, f.id);
    });
    try {
      for (const { path, json } of found.filter(f => !f.code)) {
        const workspace = new Blockly.Workspace();
        all.push({ path, workspace });
        try { Blockly.serialization.workspaces.load(catchUp(json, functions.filter(f => f.path !== path)), workspace); }
        catch { bad(`${path} has a mistake in it.`, path); }
      }
      return toCode(all, run, code.map(f => f.code));
    } finally { for (const { workspace } of all) workspace.dispose(); }
  };
  return { Color, File, gather, catchUp, build, loops };
};

globalThis.$at = (n, list, block, file) => {
  if (!(n - 1 in list)) throw Object.assign(new Error(list.length ? `There's no item ${n} in this list. It has ${list.length}.` : "This list is empty."), { block, file });
  return n - 1;
};

// Runs a .blocks program. The page comes from blocksPage in spy.js
globalThis.runBlocks = (main, files) => {
  const fail = (message, file = main, block) => {
    window.lineOf = () => [addressOf(main, file), undefined, block];
    dispatchEvent(new ErrorEvent("error", { message }));
  };
  if (!globalThis.Blockly) return fail("Couldn't load blocks. Check your internet, then try again.");
  let made;
  try { made = setUpBlocks(Blockly, javascript.javascriptGenerator, javascript.Order, jsParser, findFile).build(new Map(files), main, true); }
  catch (e) { return e.file ? fail(e.message, e.file, e.block) : fail(`${main} has a mistake in it.`); }
  runPjs(main, files.map(([path, text]) => [path, path === main ? made.code : text]), made.blocks);
};
