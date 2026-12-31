import assert from "node:assert/strict";
import test from "node:test";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { EditorState, type Extension } from "@codemirror/state";
import { codeFolding, ensureSyntaxTree, foldEffect } from "@codemirror/language";
import { commentFold, foldedLines, foldsFrom } from "../src/client/editor/folds.ts";

/** What's hidden when the first line folds */
const hides = (doc: string, language: Extension) => {
  const state = EditorState.create({ doc, extensions: language }), line = state.doc.line(1), fold = commentFold(state, line.from, line.to);
  return fold && doc.slice(fold.from, fold.to);
};

test("code folds between comments with { and }", () => {
  assert.equal(hides("// { player\n\nif (x) {\n}\n\n// } done", javascript()), "\n\nif (x) {\n}\n\n// ");
  assert.equal(hides("// {\n// { inside\n// }\n  // }\n// }", javascript()), "\n// { inside\n// }\n  // "); // goes with its own }
  assert.equal(hides("# {\nx = {}\n# }", python()), "\nx = {}\n# ");
  assert.equal(hides("/* { */\na {}\n/* } */", css()), "\na {}\n/* ");
  assert.equal(hides("<!-- { -->\n<p>\n<!-- } -->", html()), "\n<p>\n<!-- ");
  for (const doc of ["// {\nx();", "// { x }\n// }", "// hi\n// }", "if (x) {\n// }", "// {\n}"]) assert.equal(hides(doc, javascript()), null, doc);
  assert.equal(hides("#a {\n}\n#b { }", css()), null); // that's not a comment
});

test("closed code stays closed after the code above it changes", () => {
  const doc = "if (a) {\n  b();\n}\nif (a) {\n  c();\n}\n", make = (doc: string) => {
    const state = EditorState.create({ doc, extensions: [javascript(), codeFolding()] });
    ensureSyntaxTree(state, doc.length, 5000);
    return state;
  };
  const shut = (state: EditorState) => foldsFrom(state, kept).map(f => state.sliceDoc(f.from, f.to));
  const start = make(doc), kept = foldedLines(start.update({ effects: foldEffect.of({ from: 26, to: 34 }) }).state);
  assert.deepEqual(kept, [["if (a) {", 1]]);
  assert.deepEqual(shut(start), ["\n  c();\n"]);
  assert.deepEqual(shut(make("var x = 1;\n" + doc)), ["\n  c();\n"]);
  assert.deepEqual(shut(make("x();")), []); // gone
});
