// /full/id is only the program, in its own tab
import { call } from "../account/account.ts";
import { createRunner, type Program } from "../runner.ts";
import { tell } from "../tell.ts";

declare const loaded: () => void; // from theme.js

const id = location.pathname.split("/")[2]!, box = document.getElementById("program")!;
let program: Program | undefined;
try { program = window.opener?.playing?.[id]?.(); } catch {} // the other tab could be on another site by now
if (!program) {
  const { data: p, error } = await call("/programs/" + id);
  if (error) tell(error);
  else program = { name: p.name, by: p.runsAt, owner: p.since, files: new Map(Object.entries(p.files)), thumb: p.img, console: p.settings.console };
}
loaded();
if (program) {
  document.title = program.name;
  createRunner(box, { pane: true }).load(program);
}
