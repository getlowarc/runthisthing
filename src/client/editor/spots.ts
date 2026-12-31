// Finds the color or number your cursor is on, for the color picker and the number slider
import { language, syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";

/** How a color is written. Args is red, green, blue and maybe alpha, all up to 255, like fill(255, 0, 0). Or just gray, like fill(0). Unit is LÖVE's, from 0 to 1. Mode is there when colorMode changed what args mean */
export type Spot = { kind: "number" | "hex" | "rgb" | "hsl" | "args" | "unit"; from: number; to: number; mode?: Mode };
export type Mode = { hsb: boolean; max: number[] };

const n = String.raw`\s*\d*\.?\d+\s*`;
const colors: [Spot["kind"], RegExp][] = [
  ["hex", /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})(?![\w-])/gi],
  ["rgb", RegExp(String.raw`\brgba?\(${n}[\s,]${n}[\s,]${n}(?:[,/]${n}%?\s*)?\)`, "gi")],
  ["hsl", RegExp(String.raw`\bhsla?\(${n}(?:deg)?[\s,]${n}%?[\s,]${n}%?\s*(?:[,/]${n}%?\s*)?\)`, "gi")],
  ["args", RegExp(String.raw`(?<![\w$])(?:fill|stroke|background|tint|color|Color)\(${n},${n},${n}(?:,${n})?\)`, "g")],
  ["args", RegExp(String.raw`(?<![\w$.])(?:fill|stroke|background|tint|color)\(${n}(?:,${n})?\)`, "g")], // no dot, since lists have a .fill(0) too
];
const love = RegExp(String.raw`(?<![\w$])set(?:Background)?Color\(\s*\{?${n},${n},${n}(?:,${n})?\}?\s*\)`, "g"); // setColor(1, 0.5, 0) or setColor({1, 0.5, 0})
const tuple = RegExp(String.raw`(?<![\w)\]])\(${n},${n},${n}\)`, "g"); // (255, 0, 0), for pygame
export const numbersIn = (text: string) => {
  const all = text.match(/\d*\.?\d+/g)!.map(Number), [gray = 0, alpha] = all;
  return all.length > 2 ? all : alpha === undefined ? [gray, gray, gray] : [gray, gray, gray, alpha];
};

/** What the last colorMode before here said, or the first one when they're all after. Nothing if it's one the picker can't do */
function modeAt(text: string, at: number): Mode | undefined | false {
  const all = [...text.matchAll(/\bcolorMode\(\s*(?:\w+\.)?(\w+)\s*((?:,\s*[\d.]+\s*)*)\)/g)], found = all.findLast(m => m.index < at) ?? all[0];
  if (!found) return /\bcolorMode\(/.test(text) ? false : undefined;
  const hsb = found[1] === "HSB", most = found[2]!.match(/[\d.]+/g)?.map(Number) ?? [], one = most.length === 1 ? most[0] : undefined;
  if (!hsb && found[1] !== "RGB" || most.includes(0)) return false;
  const usual = hsb && /\bcreateCanvas\(/.test(text) ? [360, 100, 100, 1] : [255, 255, 255, 255]; // p5.js and PJS don't agree
  return { hsb, max: usual.map((n, i) => one ?? most[i] ?? n) };
}
const colorsAt = (text: string, at: number) => { const mode = modeAt(text, at); return mode && !mode.hsb && mode.max.every(n => n === 255) ? undefined : mode; };

export function spotAt(state: EditorState, at = state.selection.main.head): Spot | undefined {
  const line = state.doc.lineAt(at), named = state.facet(language)?.name;
  for (const [kind, words] of named === "python" ? [...colors, ["args", tuple] as const] : named === "lua" ? [["unit", love] as const, ...colors] : colors) for (const found of line.text.matchAll(words)) {
    const from = line.from + found.index, to = from + found[0].length;
    if (at < from || at > to) continue;
    // #add can be an id or a link too
    if (kind === "hex" && (!/Color|String|Attribute/.test(syntaxTree(state).resolveInner(from + 1, 1).name) || /href=["']?$/i.test(line.text.slice(0, found.index)))) continue;
    if (kind === "unit" && numbersIn(found[0]).some(n => n > 1)) continue;
    if (kind !== "args") return { kind, from, to };
    const mode = colorsAt(state.doc.toString(), from), few = found[0].match(/\d*\.?\d+/g)!.length < 3;
    // too much hue or brightness just counts as the most
    if (mode === false || numbersIn(found[0]).some((n, i) => n > (mode ? mode.hsb ? Math.max(255, mode.max[i]!) : mode.max[few && i < 3 ? 0 : i]! : 255))) continue;
    return { kind, from, to, ...mode && { mode } };
  }

  for (const side of [-1, 1] as const) {
    let node = syntaxTree(state).resolveInner(at, side);
    if (node.name === "Unit") node = node.parent!;
    if (!/^(Number|number$)/.test(node.name)) continue; // the small one is Lua's
    const size = (node.name === "NumberLiteral" ? /^[+-]?(?:\d+\.)?\d+(?=[a-z%]*$)/i : /^(?:\d+\.)?\d+$/).exec(state.sliceDoc(node.from, node.to))?.[0].length;
    if (!size) continue;
    const minus = /(?:^|[^\w)\]"'`.\s-]\s*|\breturn\s+)-$/.test(state.sliceDoc(line.from, node.from)); // -5, but not the one in x - 5
    return { kind: "number", from: node.from - +minus, to: node.from + size };
  }
}

/** What to put in when you type the ( of something that takes a color, and what goes after its ) */
export function starterAt(state: EditorState, at = state.selection.main.head): [string, string] | undefined {
  const line = state.doc.lineAt(at), before = line.text.slice(0, at - line.from), isEnd = !line.text.slice(at - line.from).trim(), named = state.facet(language)?.name;
  const node = syntaxTree(state).resolveInner(at, -1);
  if (/comment|string/i.test(node.name)) return;
  if (named === "lua") return /(?<![\w$])set(?:Background)?Color$/.test(before) ? ["1, 0, 0", ""] : undefined;
  if (named === "python") return /\w\.fill$/.test(before) && /\bpygame\b/.test(state.doc.toString()) ? ["(255, 0, 0)", ""] : undefined;
  if (named === "css") {
    const kind = /[\s:,(](rgb|hsl)$/.exec(before)?.[1];
    return kind ? [kind === "rgb" ? "255, 0, 0" : "0, 100%, 50%", isEnd && /^\s+[\w-]+:\s*\w+$/.test(before) ? ";" : ""] : undefined;
  }
  // a VariableName isn't one you're making, like in function fill()
  if (!/^(java|type)script$/.test(named ?? "") || node.name !== "VariableName" || !/(?<![\w$.])(?:fill|stroke|background|tint|color)$/.test(before)) return;
  let around = node.parent;
  while (around && !/^(ArgList|ParenthesizedExpression|ArrayExpression|ObjectExpression|Block|Script)$/.test(around.name)) around = around.parent;
  const mode = colorsAt(state.doc.toString(), at);
  return [!mode ? "255, 0, 0" : mode.hsb ? `0, ${mode.max[1]}, ${mode.max[2]}` : `${mode.max[0]}, 0, 0`, isEnd && /^(Block|Script)$/.test(around?.name ?? "") ? ";" : ""];
}

/** Number text, after dragging it that many steps */
export function slide(text: string, steps: number, least = -Infinity) {
  const places = text.split(".")[1]?.length ?? 0;
  return (Math.max(least, Math.round(+text * 10 ** places) + steps) / 10 ** places || 0).toFixed(places);
}

/** Swaps the numbers in a color for new ones, and leaves the rest how you wrote it */
export const swap = (text: string, numbers: (number | undefined)[]) => {
  let i = 0;
  if (text.match(/\d*\.?\d+/g)!.length < 3) return text.replace(/\(.*/, `(${numbers.filter(n => n !== undefined).join(", ")})`); // it was gray
  return text.replace(/\d*\.?\d+/g, old => String(numbers[i++] ?? old));
};
