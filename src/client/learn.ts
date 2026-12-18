import type { Swap } from "./app.ts";
import { count } from "./cards.ts";
import { courses, getFinished, picture } from "./courses.ts";
import { $, esc, getMe, icon } from "./page.ts";

export default async (swap: Swap) => {
  const [me, finished] = await Promise.all([getMe(), getFinished()]);
  swap(me);
  if (!courses.length) return void ($("courses").outerHTML = `<p class="quiet">Coming soon.</p>`);
  $("courses").innerHTML = courses.map(c => {
    const img = picture(c), videos = c.lessons.filter(l => l.video).length, articles = c.lessons.length - videos, done = finished(c).size;
    return `<article class="card">
      ${img ? `<img class="card-thumb" src="${img}" alt="">` : `<div class="card-thumb card-empty"><svg aria-hidden="true"><use href="#school"/></svg></div>`}
      <div class="card-info">
        <a class="card-name" href="/course?${c.id}" title="${esc(c.name)}">${esc(c.name)}</a>
        <div class="card-counts">${articles ? count("file-text", articles, articles === 1 ? "article" : "articles") : ""}${videos ? count("player-play", videos, videos === 1 ? "video" : "videos") : ""}${done ? `<span title="${done} of ${c.lessons.length} finished">${icon("circle-check")}${done} of ${c.lessons.length}<span class="unseen"> finished</span></span>` : ""}</div>
      </div>
    </article>`;
  }).join("");
};
