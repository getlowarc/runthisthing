// The editor for .blocks files. The blocks themselves are in sandbox/blocks.js
import { loops as builtIn } from "blockly/blocks";
import * as Blockly from "blockly/core";
import { javascriptGenerator, Order } from "blockly/javascript";
import * as en from "blockly/msg/en";
import { javascriptLanguage } from "@codemirror/lang-javascript";
import { EditorState } from "@codemirror/state";
import { EditorView, lineNumbers } from "@codemirror/view";
import { syntaxHighlighting } from "@codemirror/language";
import { classHighlighter } from "@lezer/highlight";
import { useEffect, useRef, useState } from "react";
import { HexColorPicker } from "react-colorful";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import "../../../sandbox/blocks.js";
import * as icons from "../icons.ts";
import { askName } from "../program/manage.ts";
import { ask, sure } from "../program/parts.ts";
import "./blocks.css";
import { languageFor, loadLanguage } from "./Editor.tsx";
import { linked } from "./build.ts";
import { isBlocks, isPjs, type Files } from "./files.ts";

type ColorField = Blockly.Field<string>;
type Func = { id?: string; name: string; params: string[]; back: boolean; path: string };
declare global {
  var setUpBlocks: (blockly: typeof Blockly, js: typeof javascriptGenerator, order: typeof Order, parser: typeof javascriptLanguage.parser, find: (files: Files, to: string, from: string) => string | undefined) => {
    Color: { open?: (field: ColorField) => void };
    File: { list?: () => string[] };
    gather: (files: Files, main: string) => { path: string; functions: Func[] }[];
    catchUp: (json: object, functions: Func[]) => object;
    build: (files: Files, main: string) => { code: string };
    loops: string[];
  };
}

Blockly.Scrollbar.scrollbarThickness = 10;
const words = Object.fromEntries(Object.entries(en).filter(e => typeof e[1] === "string")) as Record<string, string>;
for (const name in words) if (/_(TOOLTIP|HELPURL)$/.test(name)) words[name] = "";
Blockly.setLocale({
  ...words, VARIABLES_DEFAULT_NAME: "score",
  CONTROLS_FLOW_STATEMENTS_WARNING: "This only works inside a loop.",
  LISTS_CREATE_EMPTY_TITLE: "empty list", LISTS_CREATE_WITH_INPUT_WITH: "list of",
  RENAME_VARIABLE: "Rename '%1'", DELETE_VARIABLE: "Delete '%1'", DELETE_VARIABLE_CONFIRMATION: "Delete '%2' and the %1 blocks that use it?",
  VARIABLE_ALREADY_EXISTS: "You already have one called '%1'.", VARIABLE_ALREADY_EXISTS_FOR_ANOTHER_TYPE: "You already have one called '%1'.",
  ...Object.fromEntries(["DEFNORETURN", "DEFRETURN"].flatMap(x => [[`PROCEDURES_${x}_TITLE`, "function"], [`PROCEDURES_${x}_PROCEDURE`, "my function"]])),
});
Blockly.dialog.setPrompt(async (label, start, done) => done(await askName(label.replace(/:$/, ""), start) ?? null));
Blockly.dialog.setConfirm(async (question, done) => done(!!await sure(question, "Delete")));
Blockly.dialog.setAlert(async (text, done) => { await ask(`<p class="ask-name"></p><button class="btn btn-main" value="yes"><span>OK</span></button>`, box => box.querySelector("p")!.textContent = text); done?.(); });
Blockly.ContextMenuRegistry.registry.unregister("blockInline");
// new items in a list start as 0 instead of a hole, and undoing the gear puts every number back where it was
const listBlock = Blockly.Blocks.lists_create_with, { compose, saveExtraState, loadExtraState } = listBlock;
const fill = (block: Blockly.Block, numbers?: object[]) => block.inputList.filter(i => i.connection).forEach(({ connection }, i) => {
  if (numbers || !connection!.targetBlock()) connection!.setShadowState(numbers?.[i] as never ?? { type: "number", fields: { NUM: 0 } });
});
Object.assign(listBlock, {
  compose(this: Blockly.Block, gear: Blockly.Block) { compose.call(this, gear); fill(this); },
  saveExtraState(this: Blockly.Block) { return { ...saveExtraState.call(this), numbers: this.inputList.filter(i => i.connection).map(i => i.connection!.getShadowState(true)) }; },
  loadExtraState(this: Blockly.Block, state: { numbers?: object[] }) { loadExtraState.call(this, state); if (state.numbers) fill(this, state.numbers); },
});
const { Color, File, gather, catchUp, build, loops } = setUpBlocks(Blockly, javascriptGenerator, Order, javascriptLanguage.parser, (files, to, from) => { const path = linked(to, from); return files.has(path) ? path : undefined; });
for (const type of loops) builtIn.loopTypes.add(type); // for the warning on "stop this loop"

// the file that's open, and the rest of the program
let open: { files: Files; path: string } = { files: new Map(), path: "" };
const others = () => [...open.files.keys()].filter(path => (isBlocks(path) || isPjs(path)) && path !== open.path).sort();
const imported = () => gather(open.files, open.path).filter(f => f.path !== open.path).flatMap(f => f.functions);
File.list = others;

// a block for a function in another file remembers which one it is, so it's fine if the name changes there
type Call = Blockly.Block & { from?: string; getProcedureCall(): string };
for (const type of ["procedures_callnoreturn", "procedures_callreturn"]) {
  const call = Blockly.Blocks[type], { saveExtraState, loadExtraState, onchange } = call;
  Object.assign(call, {
    saveExtraState(this: Call) { return { ...saveExtraState.call(this), ...this.from && { id: this.from } }; },
    loadExtraState(this: Call, state: { id?: string }) { loadExtraState.call(this, state); this.from = state.id; },
    onchange(this: Call, e: Blockly.Events.Abstract) {
      const made = e instanceof Blockly.Events.BlockCreate && e.ids?.includes(this.id), gone = e instanceof Blockly.Events.BlockDelete;
      if (!e.recordUndo || !made && !gone) return onchange.call(this, e); // the rest is slow, and every one of these blocks hears about everything
      const name = this.getProcedureCall(), is = (n?: string) => !!n && Blockly.Names.equals(n, name);
      if (!Blockly.Procedures.getDefinition(name, this.workspace)) {
        // Blockly makes the missing function or deletes this block, and neither is right when it's in another file
        if (made && imported().some(f => is(f.name))) return;
        if (gone && !(/^procedures_def/.test(e.oldJson?.type ?? "") && is(e.oldJson!.fields?.NAME))) return;
      }
      onchange.call(this, e);
    },
  });
}

Color.open = field => {
  Blockly.DropDownDiv.clearContent(); // makes a new box, so this goes first
  const root = createRoot(Blockly.DropDownDiv.getContentDiv());
  Blockly.Events.setGroup(true); // a drag is one undo
  flushSync(() => root.render(<HexColorPicker className="block-picker" color={field.getValue()!} onChange={color => field.setValue(color)} />)); // it needs its size to find a spot
  Blockly.DropDownDiv.setColour("var(--bg)", "var(--press)");
  Blockly.DropDownDiv.showPositionedByField(field, () => { Blockly.Events.setGroup(false); setTimeout(() => root.unmount()); });
};

const groups: Record<string, [name: string, color: string, icon: string]> = {
  events: ["Events", "#0b7a3e", icons.bolt],
  draw: ["Draw", "#1759b8", icons.palette],
  control: ["Control", "#9a4b00", icons.control],
  input: ["Input", "#0b6b78", icons.mouse],
  math: ["Math", "#8a3fa8", icons.math],
  words: ["Words", "#5f6600", icons.quote],
  variables: ["Variables", "#a8326b", icons.variable],
  lists: ["Lists", "#2b4a80", icons.list],
  functions: ["Functions", "#4b4bc4", icons.func],
  console: ["Console", "#4a5560", icons.terminal],
};

class Group extends Blockly.ToolboxCategory {
  override createIconDom_() {
    const icon = document.createElement("span");
    icon.className = "icon-box";
    icon.ariaHidden = "true";
    icon.innerHTML = groups[this.getId()]![2];
    return icon;
  }
}
Blockly.registry.register(Blockly.registry.Type.TOOLBOX_ITEM, Blockly.ToolboxCategory.registrationName, Group, true);

const theme = Blockly.Theme.defineTheme("rtt", {
  name: "rtt",
  base: Blockly.Themes.Classic,
  startHats: false,
  blockStyles: Object.fromEntries([...Object.entries(groups), ["variable_blocks", groups.variables!] as const, ["math_blocks", groups.variables!] as const, ["procedure_blocks", groups.functions!] as const, ["list_blocks", groups.lists!] as const]
    .map(([id, [, colourPrimary]]) => [id, { colourPrimary, hat: id === "events" ? "cap" : "" }])),
  categoryStyles: Object.fromEntries(Object.entries(groups).map(([id, [, colour]]) => [id, { colour }])),
  fontStyle: { family: "system-ui, sans-serif", weight: "500", size: 11 },
});

const block = (type: string, numbers: Record<string, number> = {}, text: Record<string, string> = {}, more = {}) => ({
  kind: "block", type, ...more,
  inputs: {
    ...Object.fromEntries(Object.entries(numbers).map(([name, NUM]) => [name, { shadow: { type: "number", fields: { NUM } } }])),
    ...Object.fromEntries(Object.entries(text).map(([name, TEXT]) => [name, { shadow: { type: "words", fields: { TEXT } } }])),
  },
});
const blocks: Record<string, ReturnType<typeof block>[]> = {
  events: [block("when_start"), block("when_frame"), block("when_key"), block("when_key_up"), block("when_click"), block("when_mouse_up")],
  draw: [
    block("draw_background"),
    block("draw_rect", { X: 150, Y: 150, W: 100, H: 100 }),
    block("draw_round_rect", { X: 150, Y: 150, W: 100, H: 100, R: 20 }),
    block("draw_ellipse", { X: 200, Y: 200, W: 100, H: 100 }),
    block("draw_arc", { X: 200, Y: 200, W: 100, H: 100, A: 0, B: 180 }),
    block("draw_line", { X1: 100, Y1: 100, X2: 300, Y2: 300 }),
    block("draw_triangle", { X1: 200, Y1: 100, X2: 100, Y2: 300, X3: 300, Y3: 300 }),
    block("draw_text", { X: 100, Y: 200, SIZE: 30 }, { TEXT: "Hello!" }),
    block("draw_align"),
    block("draw_fill"),
    block("draw_see_through", { OPACITY: 50 }),
    block("draw_numbers", { R: 255, G: 120, B: 0 }),
    block("draw_outline", { SIZE: 5 }),
    block("draw_no_outline"),
    block("draw_at", { X: 200, Y: 200, TURN: 45, SIZE: 100 }),
  ],
  control: [block("if"), block("if_else"), block("repeat", { TIMES: 10 }), block("repeat_while"), block("count", { A: 1, B: 10 }), block("stop")],
  input: [block("mouse_x"), block("mouse_y"), block("mouse_down"), block("mouse_moved"), block("key_down"), block("timer"), block("timer_reset")],
  math: [
    block("number"), block("math", { A: 1, B: 1 }), block("random", { A: 1, B: 10 }), block("compare", { A: 1, B: 1 }), block("and_or"), block("not"),
    ...([["round", 2.5], ["sqrt", 9], ["sin", 90]] as const).map(([DO, A]) => block("math_do", { A }, {}, { fields: { DO } })),
    block("remainder", { A: 10, B: 3 }), block("keep", { A: 1, B: 1, C: 100 }), block("distance", { X1: 0, Y1: 0, X2: 100, Y2: 100 }),
  ],
  console: [block("print", {}, { TEXT: "Hello!" })],
  words: [block("words", {}, {}, { fields: { TEXT: "Hello!" } }), block("join", { B: 5 }, { A: "Score: " }), block("words_length", {}, { TEXT: "Hello!" }), block("words_letter", { AT: 1 }, { TEXT: "Hello!" }), block("words_contain", {}, { TEXT: "Hello!", PART: "ell" })],
};
// these two change with what you've made
const made: Record<string, (workspace: Blockly.WorkspaceSvg) => object[]> = {
  variables: workspace => {
    const all = workspace.getVariableMap().getVariablesOfType("").map(v => ({ fields: { VAR: { id: v.getId() } } })), newest = all.at(-1);
    return [
      { kind: "button", text: "Make a variable", callbackkey: "variable" },
      ...newest ? [block("variables_set", { VALUE: 0 }, {}, newest), block("variables_set", {}, { VALUE: "Hello!" }, newest), block("math_change", { DELTA: 1 }, {}, newest)] : [],
      ...all.map(v => block("variables_get", {}, {}, v)),
    ];
  },
  lists: workspace => {
    const newest = workspace.getVariableMap().getVariablesOfType("list").at(-1), more = { fields: { LIST: { id: newest?.getId() } } };
    const button = { kind: "button", text: "Make a list", callbackkey: "list" };
    if (!newest) return [button];
    const set = (count: number) => ({ ...block("list_set", {}, {}, more), inputs: { TO: { block: { ...block("lists_create_with", Object.fromEntries(Array.from({ length: count }, (_, i) => ["ADD" + i, i + 1])), {}, { extraState: { itemCount: count }, inline: true }) } } } });
    return [
      button, set(3), set(0), block("list_add", { ITEM: 1 }, {}, more), block("list_get", { AT: 1 }, {}, more), block("list_change", { AT: 1, TO: 0 }, {}, more),
      block("list_remove", { AT: 1 }, {}, more), block("list_length", {}, {}, more), block("list_each", {}, {}, more),
    ];
  },
  functions: workspace => [
    block("import", {}, {}, { fields: { FILE: others()[0] ?? "" } }),
    ...["defnoreturn", "defreturn"].map(x => block("procedures_" + x, x === "defreturn" ? { RETURN: 0 } : {}, {}, { fields: { NAME: "my function" } })),
    ...[...Blockly.Procedures.allProcedures(workspace).flat().map(([name, params, back]) => ({ name, params, back, id: undefined })), ...imported()].map(({ name, params, back, id }) =>
      block(back ? "procedures_callreturn" : "procedures_callnoreturn", Object.fromEntries(params.map((_, i) => ["ARG" + i, 0])), {}, { extraState: { name, params, id }, inline: true })),
  ],
};
const toolbox = { kind: "categoryToolbox", contents: Object.entries(groups).map(([id, [name]]) => ({ kind: "category", toolboxitemid: id, name, categorystyle: id, ...blocks[id] ? { contents: blocks[id] } : { custom: id } })) };

/** The PJS a .blocks file turns into, with the blocks files it imports when there are files */
export function toCode(text: string, path = "", files: Files = new Map()) {
  try { return build(new Map(files).set(path, text), path).code; } catch { return text; }
}

function Code({ text, path, files }: { text: string; path: string; files: Files }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let view: EditorView | undefined, gone = false;
    loadLanguage("a.pjs").then(() => {
      if (gone) return;
      view = new EditorView({
        parent: box.current!, doc: toCode(text, path, files),
        extensions: [lineNumbers(), EditorState.readOnly.of(true), EditorView.editable.of(false), EditorView.contentAttributes.of({ "aria-label": "Code", tabindex: "0" }), syntaxHighlighting(classHighlighter), languageFor("a.pjs")],
      });
    });
    return () => { gone = true; view?.destroy(); };
  }, [text, path, files]);
  return <div className="editor" ref={box} />;
}

// what undo and redo had when a file closed, by its text. If something else changed the file, the old steps wouldn't fit
const undos = new Map<string, Blockly.Events.Abstract[][]>();

type Props = { path: string; files: Files; wrong?: string; onChange: (text: string) => void; onRun: () => void };
export default function Blocks({ path, files, wrong, onChange, onRun }: Props) {
  const text = files.get(path) ?? "";
  const box = useRef<HTMLDivElement>(null), now = useRef(onChange), space = useRef<Blockly.WorkspaceSvg>(null), [bad, setBad] = useState(false), [code, setCode] = useState(false);
  now.current = onChange;
  open = { files, path };

  useEffect(() => {
    let start;
    try { start = JSON.parse(text || "{}"); } catch { return setBad(true); }
    const workspace = Blockly.inject(box.current!, {
      toolbox, theme, renderer: "thrasos", media: "/blockly/", sounds: false, trashcan: false, comments: false, collapse: false, disable: false,
      move: { scrollbars: true, drag: true, wheel: true }, zoom: { wheel: true, pinch: true, startScale: innerWidth > 768 ? .9 : .75, minScale: .4, maxScale: 2 },
    });
    space.current = workspace;
    for (const id in made) workspace.registerToolboxCategoryCallback(id, made[id] as never);
    for (const [button, group, type] of [["variable", "variables", ""], ["list", "lists", "list"]] as const)
      workspace.registerButtonCallback(button, () => {
        Blockly.Msg.NEW_VARIABLE_TITLE = "Name your " + button;
        Blockly.Variables.createVariableButtonHandler(workspace, name => {
          if (name) setTimeout(() => Blockly.getFocusManager().focusNode((workspace.getToolbox() as Blockly.Toolbox).getToolboxItemById(group) as Group)); // the popup closed it
        }, type);
      });
    const write = () => JSON.stringify(Blockly.serialization.workspaces.save(workspace), null, 1);
    try { Blockly.serialization.workspaces.load(catchUp(start, imported()), workspace, { recordUndo: false }); } catch { workspace.dispose(); return setBad(true); } // nothing gets saved over it
    let was = write(), last = text;
    const steps = () => [workspace.getUndoStack(), workspace.getRedoStack()];
    undos.get(text)?.forEach((old, i) => steps()[i]!.push(...old.map(e => Object.assign(e, { workspaceId: workspace.id }))));
    undos.delete(text);
    let soon = false;
    workspace.addChangeListener(e => {
      if (soon || e.isUiEvent || workspace.isDragging()) return;
      soon = true;
      queueMicrotask(() => { // it sends a lot of these at once
        soon = false;
        const text = write();
        if (text !== was) now.current(last = was = text);
      });
    });
    const watch = new ResizeObserver(() => Blockly.svgResize(workspace));
    watch.observe(box.current!);
    return () => { undos.set(last, steps().map(s => [...s])); watch.disconnect(); Blockly.DropDownDiv.hideWithoutAnimation(); workspace.dispose(); };
  }, []);

  useEffect(() => {
    const at = wrong && space.current?.getBlockById(wrong);
    space.current?.highlightBlock(at ? at.id : null);
    if (at) space.current!.centerOnBlock(at.id);
  }, [wrong]);

  if (bad) return <p className="quiet none">This file has a mistake in it.</p>;
  return (
    <div className="blocks" onKeyDownCapture={e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); onRun(); } }}>
      <div className="block-space" ref={box} inert={code} />
      {code && <Code text={text} path={path} files={files} />}
      <button className={"btn btn-second" + (code ? " is-selected" : "")} aria-pressed={code} onClick={() => setCode(!code)}><span>Code</span></button>
    </div>
  );
}
