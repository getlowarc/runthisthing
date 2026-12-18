import type { Swap } from "./app.ts";
import { findPrograms, programGrid } from "./cards.ts";
import { $, getMe, icon } from "./page.ts";

export default async (swap: Swap) => {
  const [me, first] = await Promise.all([getMe(), findPrograms("Trending")]);
  swap(me);
  await programGrid(["Trending", "Recent", "Top"], first);
  if (first.error || first.data.programs.length) return;
  $("sort").hidden = true;
  $("page").innerHTML = `<p class="quiet">No programs yet.</p><a class="btn btn-main" href="/program?new"><span>${icon("plus")}New program</span></a>`;
};
