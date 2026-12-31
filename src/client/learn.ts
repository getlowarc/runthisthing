import type { Swap } from "./app.ts";
import { card, count } from "./cards.ts";
import { courses, getProgress, kindOf, picture } from "./courses.ts";
import { $, getMe, icon, typeIcon } from "./page.ts";

export default async (swap: Swap) => {
  const [me, { finished }] = await Promise.all([getMe(), getProgress()]);
  swap(me);
  if (!courses.length) return void ($("courses").outerHTML = `<p class="none">Coming soon.</p>`);
  $("courses").innerHTML = courses.map(c => {
    const img = picture(c), done = finished(c).size, kinds = Map.groupBy(c.lessons, l => kindOf(l)[2]);
    return card({
      name: c.name, url: "/course/" + c.id, icon: c.type ? typeIcon(c.type) : "school", img,
      counts: [...kinds].map(([many, { 0: l, length }]) => count(kindOf(l!)[0], length, length === 1 ? kindOf(l!)[1].toLowerCase() : many)).join("") + (done ? `<span title="${done} of ${c.lessons.length} finished">${icon("circle-check")}${done} of ${c.lessons.length}<span class="unseen"> finished</span></span>` : ""),
    });
  }).join("");
};
