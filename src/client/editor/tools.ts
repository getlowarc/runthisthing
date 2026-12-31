// The color picker and the number slider. They show up when your cursor is on a color or a number
import { insertBracket } from "@codemirror/autocomplete";
import { isolateHistory } from "@codemirror/commands";
import { Annotation, EditorSelection, Prec, StateField, Transaction, type EditorState } from "@codemirror/state";
import { EditorView, repositionTooltips, showTooltip, type Tooltip } from "@codemirror/view";
import { createElement, type ComponentType } from "react";
import { HexAlphaColorPicker, HexColorPicker, HslaColorPicker, HslColorPicker, HsvaColorPicker, HsvColorPicker, RgbaColorPicker, RgbColorPicker } from "react-colorful";
import { createRoot } from "react-dom/client";
import { slider } from "../icons.ts";
import { numbersIn, slide, spotAt, starterAt, swap, type Spot } from "./spots.ts";

const ours = Annotation.define<number>(); // how long the new text is
type Found = Spot & { tooltip: Tooltip };
const look = (state: EditorState, typing = false): Found | null => {
  const { main } = state.selection, spot = main.empty || /^\(?\d+, \d+%?, \d+%?\)?$/.test(state.sliceDoc(main.from, main.to)) ? spotAt(state) : undefined;
  // the slider covers the line above, so it stays away while you type
  return spot && !(typing && spot.kind === "number") ? { ...spot, tooltip: { pos: spot.from, above: spot.kind === "number", create: spot.kind === "number" ? numberTool : colorTool } } : null;
};
const spot = StateField.define<Found | null>({
  create: state => look(state),
  update(now, tr) {
    const size = tr.annotation(ours);
    if (now && size !== undefined) return { ...now, to: now.from + size };
    return tr.docChanged || tr.selection ? look(tr.state, tr.isUserEvent("input") || tr.isUserEvent("delete")) : now;
  },
  provide: field => showTooltip.from(field, now => now?.tooltip ?? null),
});

// Typing the ( of a color puts red in, picked so typing replaces it. It goes with closing brackets, so turning that off turns this off
const starter = Prec.high(EditorView.inputHandler.of((view, from, to, text) => {
  const { state } = view;
  if (from !== to || view.composing || state.readOnly || state.selection.ranges.length > 1) return false;
  const line = state.doc.lineAt(from);
  // the ; is already there
  if (text === ";" && state.sliceDoc(from, from + 1) === ";" && /\b(?:fill|stroke|background|tint|color|rgb|hsl)\(.*\)$/.test(line.text.slice(0, from - line.from))) {
    view.dispatch({ selection: { anchor: from + 1 }, userEvent: "input.type" });
    return true;
  }
  const found = text === "(" && starterAt(state, from), bracket = found && insertBracket(state, "(");
  if (!found || !bracket) return false;
  view.dispatch(bracket);
  const [color, end] = found, at = from + 1;
  view.dispatch({
    changes: [{ from: at, insert: color }, { from: at + 1, insert: end }], selection: { anchor: at, head: at + color.length },
    annotations: isolateHistory.of("full"), userEvent: "input.complete",
  });
  return true;
}));
export const tools = [spot, starter];

/** Changes the code under the tool. Everything between start and stop is one undo */
function changer(view: EditorView) {
  let dragging = false, changed = false;
  const get = () => { const { from, to } = view.state.field(spot)!; return view.state.sliceDoc(from, to); };
  const put = (text: string) => {
    const { from, to } = view.state.field(spot)!;
    if (text === get()) return;
    view.dispatch({
      changes: { from, to, insert: text }, selection: { anchor: from + Math.min(Math.max(view.state.selection.main.head - from, 0), text.length) },
      // undo always joins this kind of change to the last one, no matter how slow you drag
      annotations: [ours.of(text.length), dragging && changed ? Transaction.userEvent.of("input.type.compose") : isolateHistory.of("before")],
    });
    changed = true;
  };
  const start = () => { [dragging, changed] = [true, false]; };
  const stop = () => { dragging = false; view.dispatch({ annotations: isolateHistory.of("full") }); };
  return { get, put, start, stop };
}

// Safari takes you out of the code when you press a button, and that would hide it
const stay = (e: Event) => e.preventDefault();

function numberTool(view: EditorView) {
  const dom = document.createElement("button"), { get, put, start, stop } = changer(view);
  dom.type = "button";
  dom.className = "number-tool";
  dom.innerHTML = slider;
  dom.role = "slider";
  dom.ariaLabel = "Change the number";
  dom.onmousedown = stay;
  const tell = () => { dom.ariaValueNow = get(); };
  // x-1 can't go under 0, since x--1 means something else
  const least = () => { const { from } = view.state.field(spot)!; return view.state.sliceDoc(from - 1, from) === "-" ? 0 : undefined; };
  let from = 0, text = "", moved = false;
  dom.onpointerdown = e => {
    e.preventDefault();
    dom.setPointerCapture(e.pointerId);
    [from, text, moved] = [e.clientX, get(), false];
    start();
  };
  dom.onpointermove = e => {
    if (!dom.hasPointerCapture(e.pointerId)) return;
    const steps = Math.trunc((e.clientX - from) / 2);
    moved ||= !!steps;
    if (moved) put(slide(text, steps, least()));
  };
  dom.onpointerup = e => {
    const { left, width } = dom.getBoundingClientRect();
    if (!moved) put(slide(text, e.clientX < left + width / 2 ? -1 : 1, least()));
  };
  dom.onlostpointercapture = stop;
  dom.onkeydown = e => {
    const way = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (way) { e.preventDefault(); put(slide(get(), way, least())); }
    if (e.key === "Escape") view.focus();
  };
  return {
    dom, mount: tell, update: () => { if (view.state.field(spot)?.kind === "number") tell(); },
    getCoords(pos: number) {
      const a = view.coordsAtPos(pos, 1);
      if (!a) return null!; // the editor is hidden. CodeMirror is fine with null, its types just don't say so
      const b = view.coordsAtPos(view.state.field(spot)!.to, -1) ?? a, left = (a.left + b.right - dom.offsetWidth) / 2;
      return { left, right: left, top: a.top - 2, bottom: a.bottom + 2 };
    },
  };
}

function colorTool(view: EditorView) {
  const dom = document.createElement("div"), { get, put, start, stop } = changer(view);
  dom.className = "color-tool";
  dom.innerHTML = `<button type="button" aria-label="Pick a color"></button><div hidden></div>`;
  const button = dom.querySelector("button")!, box = dom.querySelector("div")!, root = createRoot(box);
  const offset = { x: 0, y: 4 };
  let at = view.state.field(spot)!, long = false;

  // what the picker wants, and the same thing for CSS
  const read = () => {
    const { kind } = at, text = get();
    if (kind === "hex") return { color: text as any, css: text, alpha: [5, 9].includes(text.length) };
    if (kind === "args" && at.mode) {
      const { hsb, max } = at.mode, few = text.match(/\d*\.?\d+/g)!.length < 3, all = numbersIn(text), part = (i: number) => Math.min(1, all[i]! / max[i]!), a = all[3] === undefined ? 1 : part(3);
      if (!hsb) { const [r, g, b] = [0, 1, 2].map(i => Math.round(part(i) * 255)); return { color: { r, g, b, a }, css: `rgb(${r} ${g} ${b} / ${a})`, alpha: all[3] !== undefined }; }
      const [h, s, v] = few ? [0, 0, part(2)] : [part(0), part(1), part(2)] as const, l = v * (1 - s / 2);
      return { color: { h: h * 360, s: s * 100, v: v * 100, a }, css: `hsl(${h * 360} ${l && l < 1 ? (v - l) / Math.min(l, 1 - l) * 100 : 0}% ${l * 100}% / ${a})`, alpha: all[3] !== undefined };
    }
    const unit = kind === "unit" ? 255 : 1, [a = 0, b = 0, c = 0] = numbersIn(text).map(n => Math.round(n * unit)), last = numbersIn(text)[3], percent = /%\s*\)$/.test(text) && last !== undefined;
    const alpha = last === undefined ? 1 : kind === "args" ? last / 255 : percent ? last / 100 : last;
    return { color: kind === "hsl" ? { h: a, s: b, l: c, a: alpha } : { r: a, g: b, b: c, a: alpha }, css: kind === "hsl" ? `hsl(${a} ${b}% ${c}% / ${alpha})` : `rgb(${a} ${b} ${c} / ${alpha})`, alpha: last !== undefined };
  };
  const change = (color: any) => {
    const { kind } = at, old = get();
    if (kind === "hex") return put(/[A-F]/.test(old) ? color.toUpperCase() : color);
    const { a = 1 } = color, alpha = !long ? undefined : kind === "args" ? Math.round(a * 255) : /%\s*\)$/.test(old) ? Math.round(a * 100) : a;
    if (at.mode) {
      const { hsb, max } = at.mode, parts = hsb ? [color.h / 360, color.s / 100, color.v / 100] : [color.r / 255, color.g / 255, color.b / 255];
      return put(swap(old, [...parts, ...long ? [a] : []].map((n, i) => +(n * max[i]!).toFixed(max[i]! > 1 ? 0 : 2))));
    }
    if (kind === "unit") return put(swap(old, [color.r, color.g, color.b].map(n => +(n / 255).toFixed(2)).concat(long ? [+a.toFixed(2)] : [])));
    put(swap(old, kind === "hsl" ? [color.h, color.s, color.l, alpha] : [color.r, color.g, color.b, alpha]));
  };
  const paint = () => dom.style.setProperty("--color", read().css);
  const draw = () => {
    const { color } = read();
    const Picker = { hex: long ? HexAlphaColorPicker : HexColorPicker, rgb: long ? RgbaColorPicker : RgbColorPicker, args: at.mode?.hsb ? long ? HsvaColorPicker : HsvColorPicker : long ? RgbaColorPicker : RgbColorPicker, unit: long ? RgbaColorPicker : RgbColorPicker, hsl: long ? HslaColorPicker : HslColorPicker }[at.kind as "hex"] as ComponentType<any>;
    root.render(createElement(Picker, { key: at.from, color, onChange: change }));
  };
  const open = (on: boolean) => {
    if (on === !box.hidden) return;
    long = read().alpha;
    if (on) draw();
    box.hidden = !on;
    dom.classList.toggle("is-open", on);
    repositionTooltips(view);
  };
  dom.onpointerenter = e => { if (e.pointerType === "mouse" && !e.buttons) open(true); };
  button.onmousedown = stay;
  button.onclick = () => open(true);
  dom.onkeydown = e => { if (e.key === "Escape") { open(false); view.focus(); } };
  box.onpointerdown = () => {
    start();
    for (const done of ["pointerup", "pointercancel"]) addEventListener(done, stop, { once: true });
  };

  return {
    dom, mount: paint, offset,
    update({ transactions }: { transactions: readonly Transaction[] }) {
      const now = view.state.field(spot);
      if (!now || now.kind === "number" || !transactions.length) return;
      const moved = now.from !== at.from || now.kind !== at.kind;
      at = now;
      paint();
      if (moved) open(false);
      else if (!box.hidden && transactions.some(tr => tr.docChanged && tr.annotation(ours) === undefined)) draw();
    },
    destroy: () => setTimeout(() => root.unmount()),
    getCoords(pos: number) {
      const row = view.moveToLineBoundary(EditorSelection.cursor(pos), true).head, end = view.coordsAtPos(row, -1), here = view.coordsAtPos(pos, 1);
      if (!here) return null!;
      const beside = !!end && end.right + 60 < view.scrollDOM.getBoundingClientRect().right;
      dom.classList.toggle("is-beside", beside);
      offset.y = beside ? -17 : 4; // half its height back up, so it goes next to the line and not under it
      if (!beside) return here;
      const middle = (end.top + end.bottom) / 2;
      return { left: end.right + 16, right: end.right + 16, top: middle, bottom: middle };
    },
  };
}
