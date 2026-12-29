// Folds the code between two comments, like // { and // }
import { foldService } from "@codemirror/language";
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
