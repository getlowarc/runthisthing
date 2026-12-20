// The lines that show how far code is indented
import { getIndentUnit, indentUnit } from "@codemirror/language";
import { countColumn, type EditorState, type Range } from "@codemirror/state";
import { Decoration, ViewPlugin, type DecorationSet, type EditorView } from "@codemirror/view";

const own = (state: EditorState, n: number) => {
  const { text } = state.doc.line(n), at = text.search(/\S/);
  return { blank: at < 0, width: countColumn(text, state.tabSize, at < 0 ? text.length : at) };
};
/** How far line n is indented. Empty lines go with the code around them, so the lines don't have gaps */
export function indentOf(state: EditorState, n: number) {
  const { blank, width } = own(state, n);
  if (!blank) return width;
  const near = (way: number) => {
    for (let i = n + way; i > 0 && i <= state.doc.lines && Math.abs(i - n) < 100; i += way) {
      const line = own(state, i);
      if (!line.blank) return line.width;
    }
    return 0;
  };
  return Math.max(width, Math.min(near(-1), near(1)));
}

const draw = ({ state, visibleRanges }: EditorView) => {
  const unit = getIndentUnit(state), marks: Range<Decoration>[] = [];
  for (const { from, to } of visibleRanges) for (let n = state.doc.lineAt(from).number; n <= state.doc.lineAt(to).number; n++) {
    const width = indentOf(state, n);
    if (width) marks.push(Decoration.line({ class: "cm-indent", attributes: { style: `--indent: ${width}ch; --unit: ${unit}ch` } }).range(state.doc.line(n).from));
  }
  return Decoration.set(marks);
};
export const indentLines = ViewPlugin.fromClass(class {
  decorations: DecorationSet;
  constructor(view: EditorView) { this.decorations = draw(view); }
  update({ docChanged, viewportChanged, startState, state, view }: { docChanged: boolean; viewportChanged: boolean; startState: EditorState; state: EditorState; view: EditorView }) {
    if (docChanged || viewportChanged || startState.facet(indentUnit) !== state.facet(indentUnit) || startState.tabSize !== state.tabSize) this.decorations = draw(view);
  }
}, { decorations: plugin => plugin.decorations });
