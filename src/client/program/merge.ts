// Puts a fork's changes into the newest version of the original
import { diff3Merge } from "node-diff3";
import { isBlocks, type Files } from "../editor/files.ts";

/** base is what the fork started from. keep says whose lines to use when both changed the same ones. A .blocks file is all one or all the other */
export function merge(base: Files, now: Files, theirs: Files, keep: "now" | "theirs") {
  const files = new Map(now), clashes: string[] = [];
  for (const path of new Set([...now.keys(), ...theirs.keys()])) {
    const was = base.get(path), a = now.get(path), b = theirs.get(path);
    if (a === b || b === was) continue;
    let text = b;
    if (a !== was) {
      const parts = a === undefined || b === undefined || isBlocks(path) ? undefined : diff3Merge(a.split("\n"), (was ?? "").split("\n"), b.split("\n"));
      if (!parts || parts.some(p => p.conflict)) clashes.push(path);
      text = parts ? parts.flatMap(p => p.ok ?? p.conflict![keep === "now" ? "a" : "b"]).join("\n") : keep === "now" ? a : b;
    }
    if (text === undefined) files.delete(path);
    else files.set(path, text);
  }
  return { files, clashes };
}
