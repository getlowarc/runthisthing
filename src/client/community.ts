import type { Swap } from "./app.ts";
import { fillTypes, findPrograms, programGrid } from "./cards.ts";
import { $, getMe, icon } from "./page.ts";

export default async (swap: Swap) => {
  const [me, first] = await Promise.all([getMe(), findPrograms("Trending")]);
  swap(me);
  fillTypes($("type"));
  await programGrid(["Trending", "Recent", "Top"], first, "", $("type"));
  if (first.error || first.data.programs.length) return;
  $("sort").hidden = $("type").hidden = true;
  $("page").innerHTML = `<p class="none">No programs yet.</p><a class="btn btn-main" href="/program/new"><span>${icon("plus")}New Program</span></a>`;
};
