import assert from "node:assert/strict";
import test from "node:test";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { EditorState, type Extension } from "@codemirror/state";
import { commentFold } from "../src/client/editor/folds.ts";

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
