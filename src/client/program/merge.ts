// Puts a fork's changes, or another developer's, into the newest version
import { diff3Merge, diffIndices } from "node-diff3";
import { isBlocks, type Files } from "../editor/files.ts";

const lines = (text: string) => text.split(/\r\n?|\n/); // the editor only has \n

/** base is what the fork started from. keep says whose lines to use when both changed the same ones. A .blocks file is all one or all the other */
export function merge(base: Files, now: Files, theirs: Files, keep: "now" | "theirs") {
  const files = new Map(now), clashes: string[] = [];
  for (const path of new Set([...now.keys(), ...theirs.keys()])) {
    const was = base.get(path), a = now.get(path), b = theirs.get(path);
    if (a === b || b === was) continue;
    let text = b;
    if (a !== was) {
      const parts = a === undefined || b === undefined || isBlocks(path) ? undefined : diff3Merge(lines(a), lines(was ?? ""), lines(b));
      if (!parts || parts.some(p => p.conflict)) clashes.push(path);
      text = parts ? parts.flatMap(p => p.ok ?? p.conflict![keep === "now" ? "a" : "b"]).join("\n") : keep === "now" ? a : b;
    }
    if (text === undefined) files.delete(path);
    else files.set(path, text);
  }
  return { files, clashes };
}

/** What to change to get from one text to the other, for CodeMirror. Only the lines that are different, so your cursor stays put */
export function edits(from: string, to: string) {
  const old = lines(from), starts = [0];
  for (const line of old) starts.push(starts.at(-1)! + line.length + 1);
  return diffIndices(old, lines(to)).map(({ buffer1: [at, count], buffer2Content: added }) => {
    const start = starts[at]!, end = starts[at + count]!, insert = added.map(l => l + "\n").join("");
    if (end <= from.length) return { from: start, to: end, insert };
    // the last line has no \n after it
    return count && insert ? { from: start, to: from.length, insert: insert.slice(0, -1) } : { from: start - 1, to: from.length, insert: insert && "\n" + insert.slice(0, -1) };
  });
}
