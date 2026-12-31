// Folds the code between two comments, like // { and // }
import { foldable, foldedRanges, foldService } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";

type Tokens = { line?: string; block?: { open: string } };

export function commentFold(state: EditorState, from: number, to: number) {
  const first = state.doc.lineAt(from), start = first.text.search(/\S/);
  if (start < 0 || !first.text.includes("{")) return null;
  const { line, block } = state.languageDataAt<Tokens>("commentTokens", from + start, 1)[0] ?? {};
  const mark = [line, block?.open].find(m => m && first.text.startsWith(m, start));
  if (!mark) return null;
  let depth = 0;
  for (let n = first.number; n <= state.doc.lines; n++) {
    const at = n === first.number ? first : state.doc.line(n);
    if (!at.text.trimStart().startsWith(mark)) continue;
    for (const { 0: brace, index } of at.text.matchAll(/[{}]/g)) {
      if (brace === "{") depth++;
      else if (depth && !--depth && n > first.number) return { from: to, to: at.from + index };
    }
    if (!depth) return null;
  }
  return null;
}
export const commentFolds = foldService.of(commentFold);

// What you closed stays closed. It goes by the line's text, and which one it is if there's more than one, so it still works after code above it changes
export type Kept = [text: string, nth: number][];
export function foldedLines(state: EditorState) {
  const kept: Kept = [], on = new Set<number>(), seen = new Map<string, number>();
  foldedRanges(state).between(0, state.doc.length, from => { on.add(state.doc.lineAt(from).number); });
  for (let n = 1; on.size && n <= state.doc.lines; n++) {
    const { text } = state.doc.line(n), nth = seen.get(text) ?? 0;
    seen.set(text, nth + 1);
    if (on.delete(n)) kept.push([text, nth]);
  }
  return kept;
}
export function foldsFrom(state: EditorState, kept: Kept) {
  const wanted = new Set(kept.map(([text, nth]) => nth + " " + text)), seen = new Map<string, number>(), folds: { from: number; to: number }[] = [];
  for (let n = 1; wanted.size && n <= state.doc.lines; n++) {
    const line = state.doc.line(n), nth = seen.get(line.text) ?? 0;
    seen.set(line.text, nth + 1);
    const fold = wanted.delete(nth + " " + line.text) && foldable(state, line.from, line.to);
    if (fold) folds.push(fold);
  }
  return folds;
}

const keyOf = (id: string) => "closed " + id;
export function readFolds(id: string): Record<string, Kept> {
  try { return JSON.parse(localStorage.getItem(keyOf(id))!) ?? {}; } catch { return {}; }
}
export function keepFolds(id: string, all: Record<string, Kept>) {
  try {
    if (Object.keys(all).length) localStorage.setItem(keyOf(id), JSON.stringify(all));
    else localStorage.removeItem(keyOf(id));
  } catch {} // no room
}
