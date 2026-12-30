import type { Swap } from "./app.ts";
import { findPrograms, programGrid } from "./cards.ts";
import { $, getMe, icon, typeNames } from "./page.ts";

export default async (swap: Swap) => {
  const [me, first] = await Promise.all([getMe(), findPrograms("Trending")]);
  swap(me);
  $("type").innerHTML = `<button><selectedcontent></selectedcontent></button>${Object.entries({ "": "All types", ...typeNames }).map(([type, name]) => `<option value="${type}">${name}</option>`).join("")}`;
  await programGrid(["Trending", "Recent", "Top"], first, "", $("type"));
  if (first.error || first.data.programs.length) return;
  $("sort").hidden = $("type").hidden = true;
  $("page").innerHTML = `<p class="none">No programs yet.</p><a class="btn btn-main" href="/program/new"><span>${icon("plus")}New Program</span></a>`;
};
