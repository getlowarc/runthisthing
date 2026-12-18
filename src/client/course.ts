// One course. ?course lists its lessons, and ?course&lesson is one of them
import type { Swap } from "./app.ts";
import { courses, picture, textOf } from "./courses.ts";
import { renderLesson } from "./docs.ts";
import { $, esc, getMe, icon, show } from "./page.ts";
import { here } from "./visit.ts";

export default async (swap: Swap) => {
  const [id, part] = location.search.slice(1).split("&");
  const course = courses.find(c => c.id === id), at = course?.lessons.findIndex(l => l.id === part) ?? -1, lesson = course?.lessons[at];
  const [me, text] = await Promise.all([getMe(), course && lesson ? here(textOf(course, lesson)) : ""]);
  swap(me);
  show(me, "learn");
  const box = $("course");
  if (!course || part && !lesson) return void (box.innerHTML = `<p>There's no ${course ? "lesson" : "course"} here.</p><a class="btn btn-second" href="${course ? "/course?" + id : "/learn"}"><span>${course ? esc(course.name) : "Learn"}</span></a>`);
  document.title = `${lesson ? lesson.name + " - " : ""}${course.name} - RunThisThing`;
  if (!lesson) return void (box.innerHTML = `<h1>${esc(course.name)}</h1>
    <ol class="people lessons">${course.lessons.map(l => `<li><a class="btn" href="/course?${id}&${l.id}"><span>${icon(l.video ? "player-play" : "file-text")}<span class="cut">${esc(l.name)}</span><span class="quiet">${l.video ? "Video" : "Article"}</span></span></a></li>`).join("")}</ol>`);

  const img = picture(course), go = (l: typeof lesson | undefined, way: string, kind: string) => l ? `<a class="btn ${kind}" href="/course?${id}&${l.id}" aria-label="${way}: ${esc(l.name)}" title="${esc(l.name)}"><span>${way}</span></a>` : "";
  box.innerHTML = `
    <div class="program-top"><div class="program-name"><h1>${esc(lesson.name)}</h1><p class="quiet">in <a href="/course?${id}">${esc(course.name)}</a></p></div></div>
    ${lesson.video ? `<div class="video"><div class="cover">${img ? `<img src="${img}" alt="">` : ""}<button class="btn btn-main" id="play" aria-label="Play">${icon("player-play")}</button></div></div>` : ""}
    ${text ? `<article class="doc">${renderLesson(text, course.id, file => picture(course, file))}</article>` : ""}
    <nav class="lesson-go" aria-label="Lessons">${go(course.lessons[at - 1], "Back", "btn-second")}${go(course.lessons[at + 1], "Next", "btn-main")}</nav>`;
  // nothing loads from YouTube until you press play
  if (lesson.video) $("play").onclick = () => {
    const video = document.createElement("iframe");
    video.src = `https://www.youtube-nocookie.com/embed/${lesson.video}?autoplay=1&rel=0`;
    video.title = lesson.name;
    video.allow = "autoplay; fullscreen; encrypted-media; picture-in-picture";
    box.querySelector(".video")!.replaceChildren(video);
    video.focus();
  };
};
