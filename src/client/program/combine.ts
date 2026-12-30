// Asks which changes to keep, showing what each one does
import type { EditorView } from "@codemirror/view";
import type { Files } from "../editor/files.ts";
import { picks } from "../page.ts";
import { ask, buttons } from "../popup.ts";
import { here } from "../visit.ts";
import type { merge } from "./merge.ts";

type Keep = "now" | "theirs";
type Ask = { title: string; word: string; choices: Record<string, Keep>; same: string; all?: boolean };

/** both merges them, keeping one side where both changed the same thing. now is what it's compared to. Only asks when it has to, unless it's all.
 * Gives back nothing if you cancel */
export async function askMerge(both: (keep: Keep) => ReturnType<typeof merge>, now: Files, { title, word, choices, same, all }: Ask): Promise<Files | undefined> {
  const { files, clashes } = both("theirs");
  if (!clashes.length && !all) return files;
  const { readyDiffs, showDiffs } = await here(import("./suggestion.ts"));
  const paths = all ? [...new Set([...now.keys(), ...files.keys()])].filter(p => clashes.includes(p) || now.get(p) !== files.get(p)) : clashes;
  const toCode = await readyDiffs(paths), views: EditorView[] = [], only = (files: Files): Files => new Map([...files].filter(([path]) => paths.includes(path)));
  let keep: Keep = "theirs";
  const box = await ask(`<h2>${title}</h2><div></div><div class="ask-diffs"></div>${buttons(word)}`, {
    fill: box => {
      const [row, diffs] = box.querySelectorAll("div"), done = box.querySelector<HTMLButtonElement>("[value=yes]")!;
      const compare = () => {
        for (const v of views.splice(0)) v.destroy();
        const after = both(keep).files;
        showDiffs(diffs!, only(now), only(after), views, (text, path, some) => toCode(text, path, new Map([...after, ...some])), same); // blocks can import the other files
      };
      if (clashes.length) {
        done.disabled = true;
        box.querySelector<HTMLElement>("form > .btn-second")!.autofocus = true; // on a pick it looks picked already
        picks(row!, "Files You Both Changed", Object.keys(choices), undefined, word => {
          keep = choices[word]!;
          done.disabled = false;
          compare();
        });
      } else row!.hidden = true;
      compare();
    },
  });
  for (const v of views) v.destroy();
  return box && both(keep).files;
}
