// One course. ?course lists its lessons, and ?course&lesson is one of them
import { call } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { courses, getFinished, picture, textOf } from "./courses.ts";
import { renderLesson } from "./docs.ts";
import { $, esc, getMe, icon, show } from "./page.ts";
import { tell } from "./tell.ts";
import { here } from "./visit.ts";

export default async (swap: Swap) => {
  const [id, part] = location.search.slice(1).split("&");
  const course = courses.find(c => c.id === id), at = course?.lessons.findIndex(l => l.id === part) ?? -1, lesson = course?.lessons[at];
  const [me, finished, text] = await Promise.all([getMe(), getFinished(), course && lesson ? here(textOf(course, lesson)) : ""]);
  swap(me);
  show(me, "learn");
  const box = $("course");
  if (!course || part && !lesson) return void (box.innerHTML = `<p>There's no ${course ? "lesson" : "course"} here.</p><a class="btn btn-second" href="${course ? "/course?" + id : "/learn"}"><span>${course ? esc(course.name) : "Learn"}</span></a>`);
  const done = finished(course);
  document.title = `${lesson ? lesson.name + " - " : ""}${course.name} - RunThisThing`;
  if (!lesson) return void (box.innerHTML = `<div class="page-top"><h1>${esc(course.name)}</h1>${done.size ? `<span class="quiet">${done.size} of ${course.lessons.length} finished</span>` : ""}</div>
    <ol class="people lessons">${course.lessons.map(l => `<li><a class="btn" href="/course?${id}&${l.id}"><span>${icon(done.has(l.id) ? "circle-check" : l.video ? "player-play" : "file-text")}<span class="cut">${esc(l.name)}${done.has(l.id) ? `<span class="unseen">, finished</span>` : ""}</span><span class="quiet">${l.video ? "Video" : "Article"}</span></span></a></li>`).join("")}</ol>`);

  const img = picture(course), go = (l: typeof lesson | undefined, way: string, kind: string) => l ? `<a class="btn ${kind}" href="/course?${id}&${l.id}" aria-label="${way}: ${esc(l.name)}" title="${esc(l.name)}"><span>${way}</span></a>` : "";
  box.innerHTML = `
    <div class="program-top"><div class="program-name"><h1>${esc(lesson.name)}</h1><p class="quiet">in <a href="/course?${id}">${esc(course.name)}</a></p></div></div>
    ${lesson.video ? `<div class="video"><div class="cover">${img ? `<img src="${img}" alt="">` : ""}<button class="btn btn-main" id="play" aria-label="Play">${icon("player-play")}</button></div></div>` : ""}
    ${text ? `<article class="doc">${renderLesson(text, course.id, file => picture(course, file))}</article>` : ""}
    <nav class="lesson-go" aria-label="Lessons">${go(course.lessons[at - 1], "Back", "btn-second")}<button class="btn btn-second" id="finish"><span>${icon("circle-check")}Finished</span></button>${go(course.lessons[at + 1], "Next", "btn-main")}</nav>`;
  const finish = $("finish"), setFinished = (on: boolean) => { finish.ariaPressed = String(on); finish.classList.toggle("is-selected", on); };
  setFinished(done.has(lesson.id));
  let waiting = false;
  finish.onclick = async () => {
    if (!me.name) return location.href = "/account";
    if (waiting) return;
    waiting = true;
    const on = finish.ariaPressed !== "true";
    setFinished(on);
    if (tell((await call(`/progress/${course.id}/${lesson.id}`, {}, on ? "PUT" : "DELETE")).error)) setFinished(!on);
    waiting = false;
  };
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
