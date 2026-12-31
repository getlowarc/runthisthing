// A banner's picture is drawn again at twice the size, since a card's is too small for one
import { api } from "../account/account.ts";
import { programOf } from "../pick.ts";
import { createRunner, type Program } from "../runner.ts";

/** Runs a program where nobody sees it, and gives back its picture. Empty if it never drew one */
export async function drawBanner(program: Program) {
  const box = document.body.appendChild(document.createElement("div"));
  box.className = "banner-shot";
  box.inert = true;
  const runner = createRunner(box.appendChild(document.createElement("section")), { banner: true });
  try {
    runner.load({ ...program, thumb: undefined, console: false });
    runner.run(false);
    for (const end = Date.now() + 12000; Date.now() < end;) {
      await new Promise(done => setTimeout(done, 1500)); // so games get past their first frame
      const picture = await runner.picture();
      if (picture) return picture;
    }
    return "";
  } finally { runner.destroy(); box.remove(); }
}

/** Draws a banner someone just picked. If that doesn't work, it keeps the picture it has */
export async function sharpen(now: string, was = "") {
  const id = programOf(now);
  if (!id || id === programOf(was)) return;
  const { data: p, error } = await api("/programs/" + id);
  if (error) return;
  const thumb = (await drawBanner({ name: p.name, by: p.runsAt, owner: p.since, files: new Map(Object.entries<string>(p.files)) })).split("base64,")[1];
  if (thumb) await api(`/programs/${id}/thumb`, { thumb }, "PUT");
}
