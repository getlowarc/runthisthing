// The blocks, and how they turn into PJS. The editor and running programs both use this, so they always match

globalThis.setUpBlocks = (Blockly, js, Order) => {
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
  let running;
  const at = block => {
    if (running) return `$at(${value(block, "AT")}, ${listOf(block)}, ${JSON.stringify(block.id)})`;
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
    key_down: block => { const key = block.getFieldValue("KEY"); return key ? [`keys[${key}]`, Order.MEMBER] : ["keyIsPressed", Order.ATOMIC]; },
    mouse_moved: block => { const way = block.getFieldValue("WAY"); return [`mouse${way} - pmouse${way}`, Order.SUBTRACTION]; },
    timer: block => [block.workspace.getBlocksByType("timer_reset").length ? "(millis() - timerStart) / 1000" : "millis() / 1000", Order.DIVISION],
    timer_reset: () => "timerStart = millis();\n",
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
  const mark = "//%1\n", marks = /^\s*\/\/'(.*)'$/;
  const makeFunction = block => {
    const name = js.getProcedureName(block.getFieldValue("NAME")), inputs = block.getVarModels().map(v => js.getVariableName(v.getId()));
    const back = block.getInput("RETURN") ? `${js.injectId(mark, block)}    return ${value(block, "RETURN")};\n` : "";
    return `let ${name} = function(${inputs.join(", ")}) {\n${js.statementToCode(block, "STACK")}${back}};\n`;
  };

  /** The PJS for a workspace, and which block each line came from. Blocks that aren't under an event don't do anything */
  const toCode = (workspace, run) => {
    running = run;
    js.init(workspace);
    js.STATEMENT_PREFIX = mark;
    const top = workspace.getTopBlocks(true), under = type => top.filter(b => b.type === type);
    const inside = (block, spaces = "    ") => js.prefixLines(js.blockToCode(block.getNextBlock()) || "", spaces);
    const when = (name, body) => body && `${name} = function() {\n${body}};\n`;

    // a function's inputs aren't variables anywhere else
    const isInput = b => { const root = b.getRootBlock(); return isFunction(root) && root.getVarModels().some(v => v.getId() === b.getFieldValue("VAR")); };
    const names = new Set(workspace.getAllBlocks(true).filter(b => /^(variables_|math_change|list_each|count)/.test(b.type) && !isInput(b)).map(b => js.getVariableName(b.getFieldValue("VAR"))));
    const all = new Set(workspace.getAllBlocks(true).filter(b => b.getField("LIST")).map(listOf));
    const functions = top.filter(isFunction).map(makeFunction), start = under("when_start").map(b => inside(b, "")).join("");
    const draw = when("draw", under("when_frame").map(b => inside(b)).join("")), clicked = when("mouseClicked", under("when_click").map(b => inside(b)).join(""));
    const mouseUp = when("mouseReleased", under("when_mouse_up").map(b => inside(b)).join(""));
    const onKey = type => under(type).map(b => {
      const key = b.getFieldValue("KEY");
      return key ? `    if (keyCode === ${key}) {\n${inside(b, "        ")}    }\n` : inside(b);
    }).join("");
    let pressed = onKey("when_key"), released = onKey("when_key_up");
    const holds = [...functions, start, draw, clicked, mouseUp, pressed, released].some(code => /\bkeys\[/.test(code)); // keeps track of what's down
    if (holds) [pressed, released] = ["    keys[keyCode] = true;\n" + pressed, "    keys[keyCode] = false;\n" + released];

    // let and not var, or a variable called width would change the real one
    const code = [
      [...names].map(name => `let ${name} = 0;\n`).join("") + [...all].map(name => `let ${name} = [];\n`).join("") + (holds ? "let keys = {};\n" : "") + (workspace.getBlocksByType("timer_reset").length ? "let timerStart = 0;\n" : ""),
      ...functions, start, draw, when("keyPressed", pressed), when("keyReleased", released), clicked, mouseUp,
    ].filter(Boolean).join("\n");
    js.STATEMENT_PREFIX = null;
    const lines = [], blocks = [];
    let block;
    for (const line of code.split("\n")) {
      const id = marks.exec(line)?.[1];
      if (id) block = id;
      else { lines.push(line); blocks.push(block); }
    }
    return { code: lines.join("\n"), blocks };
  };
  return { Color, toCode, loops };
};

globalThis.$at = (n, list, block) => {
  if (!(n - 1 in list)) throw Object.assign(new Error(list.length ? `There's no item ${n} in this list. It has ${list.length}.` : "This list is empty."), { block });
  return n - 1;
};

// Runs a .blocks program. The page comes from blocksPage in spy.js
globalThis.runBlocks = (main, files) => {
  const fail = message => dispatchEvent(new ErrorEvent("error", { message }));
  if (!globalThis.Blockly) return fail("Couldn't load blocks. Check your internet, then try again.");
  const { toCode } = setUpBlocks(Blockly, javascript.javascriptGenerator, javascript.Order), workspace = new Blockly.Workspace();
  let made;
  try {
    Blockly.serialization.workspaces.load(JSON.parse(new Map(files).get(main) || "{}"), workspace);
    made = toCode(workspace, true);
  } catch { return fail(`${main} has a mistake in it.`); }
  runPjs(main, files.map(([path, text]) => [path, path === main ? made.code : text]), made.blocks);
};
