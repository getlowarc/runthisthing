// One course. /course/name lists its units and what's in them, and /course/name/lesson is one of them
import { api, call } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { courses, filesOf, getProgress, goalsOf, kindOf, picture, textOf, type Course } from "./courses.ts";
import { renderLesson } from "./docs.ts";
import { $, esc, getMe, icon, show, type Me } from "./page.ts";
import { bestText, showQuiz } from "./quiz.ts";
import { tell } from "./tell.ts";
import { here } from "./visit.ts";

export default async (swap: Swap) => {
  const [, , id, part] = location.pathname.split("/");
  const course = courses.find(c => c.id === id), at = course?.lessons.findIndex(l => l.id === part) ?? -1, lesson = course?.lessons[at];
  const asks = lesson?.quiz || lesson?.test;
  const [me, { finished, best }, text, asked] = await Promise.all([getMe(), getProgress(), course && lesson ? here(textOf(course, lesson)) : "", asks ? api(`/quizzes/${id}/${part}`) : undefined]);
  swap(me);
  show(me, "learn");
  const box = $("course");
  if (!course || part && !lesson) return void (box.innerHTML = `<p>There's no ${course ? "lesson" : "course"} here.</p><a class="btn btn-second" href="${course ? "/course/" + id : "/learn"}"><span>${course ? esc(course.name) : "Learn"}</span></a>`);
  const done = finished(course);
  document.title = `${lesson ? lesson.name + " - " : ""}${course.name}`;
  if (!lesson) return void (box.innerHTML = `<div class="page-top"><h1>${esc(course.name)}</h1>${done.size ? `<span class="quiet">${done.size} of ${course.lessons.length} finished</span>` : ""}</div>
    <p class="quiet">Version ${esc(course.version)}, updated ${new Date(course.updated + "T00:00").toLocaleDateString(undefined, { dateStyle: "long" })}</p>
    ${course.units.map((u, i) => { const did = u.lessons.filter(l => done.has(l.id)).length; return `<section aria-labelledby="unit-${i + 1}"><div class="page-top"><h2 id="unit-${i + 1}">Unit ${i + 1}: ${esc(u.name)}</h2>${did ? `<span class="quiet">${did} of ${u.lessons.length}</span>` : ""}</div>
      <ol class="people lessons">${u.lessons.map(l => `<li><a class="btn" href="/course/${id}/${l.id}"><span>${icon(done.has(l.id) ? "circle-check" : kindOf(l)[0])}<span class="cut">${esc(l.name)}${done.has(l.id) ? `<span class="unseen">, finished</span>` : ""}</span><span class="quiet">${kindOf(l)[1]}</span></span></a></li>`).join("")}</ol></section>`; }).join("")}`);

  const unit = course.units.findIndex(u => u.lessons.includes(lesson));
  const img = picture(course), go = (l: typeof lesson | undefined, way: string, kind: string) => l ? `<a class="btn ${kind}" href="/course/${id}/${l.id}" aria-label="${way}: ${esc(l.name)}" title="${esc(l.name)}"><span>${way}</span></a>` : "";
  box.innerHTML = `
    <div class="program-top"><div class="program-name"><h1>${esc(lesson.name)}</h1><p class="quiet">Unit ${unit + 1} of <a href="/course/${id}">${esc(course.name)}</a><span id="best">${asks ? bestText(best(course, lesson)) : lesson.project && done.has(lesson.id) ? " · Finished" : ""}</span></p></div></div>
    ${lesson.video ? `<div class="video"><div class="cover">${img ? `<img src="${img}" alt="">` : ""}<button class="btn btn-main" id="play" aria-label="Play">${icon("player-play")}</button></div></div>` : ""}
    ${lesson.project ? `<section class="example" id="project" aria-label="${esc(lesson.name)}"></section>` : ""}
    ${text ? `<article class="doc">${renderLesson(text, course.id, file => picture(course, file))}</article>` : ""}
    ${asks ? `<div class="quiz" id="quiz"></div>` : ""}
    <nav class="lesson-go" aria-label="Lessons">${go(course.lessons[at - 1], "Back", "btn-second")}${asks || lesson.project ? "" : `<button class="btn btn-second" id="finish"><span>${icon("circle-check")}Finished</span></button>`}${go(course.lessons[at + 1], "Next", "btn-main")}</nav>
    ${asks ? "" : `<section class="lesson-talk"><h2>Discussion<span class="quiet" id="count"></span></h2><div id="talk"></div></section>`}`;
  if (asked) return void (tell(asked.error) || showQuiz($("quiz"), course, lesson, asked.data));
  const shown = examples(box, course, lesson.id, !!me.name).catch(console.error);
  // examples push the comments down, so a link to one waits for them
  void Promise.resolve(location.hash && shown).then(() => talk(`/lessons/${id}.${part}/comments`, me));
  if (lesson.project) {
    const { openExample } = await here(import("./editor/Example.tsx")), [start, goals] = await here(Promise.all([filesOf(course, lesson.id + "/"), goalsOf(course, lesson.id)]));
    return openExample($("project"), { id: `${id}/${part}`, name: lesson.name, start, signedIn: !!me.name, goals, onDone: async () => {
      if (done.has(lesson.id) || !me.name) return;
      done.add(lesson.id);
      if (tell((await call(`/progress/${id}/${part}`, {}, "PUT")).error)) done.delete(lesson.id);
      else $("best").textContent = " · Finished";
    } });
  }
  const finish = $("finish"), setFinished = (on: boolean) => finish.ariaPressed = String(on);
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

async function examples(box: HTMLElement, course: Course, lesson: string, signedIn: boolean) {
  const spots = [...box.querySelectorAll<HTMLElement>("[data-example]")];
  if (!spots.length) return;
  const { openExample } = await here(import("./editor/Example.tsx"));
  for (const spot of spots) {
    const folder = spot.dataset.example!, name = spot.textContent!, [start, goals] = await here(Promise.all([filesOf(course, folder), goalsOf(course, folder.slice(0, -1))]));
    const at = document.createElement("section");
    at.className = "example";
    at.ariaLabel = name;
    spot.parentElement!.replaceWith(at);
    openExample(at, { id: `${course.id}/${lesson}/${folder}`, name, start, first: spot.dataset.view, signedIn, goals });
  }
}

// it shows up after the lesson, so the lesson doesn't wait for it
async function talk(saveTo: string, me: Me) {
  const { loadComments, openDiscussion } = await here(import("./comments/Discussion.tsx"));
  const { comments, error } = await here(loadComments(saveTo));
  if (tell(error)) return;
  openDiscussion($("talk"), {
    user: me.name, nick: me.nick, img: me.img, owner: "", developers: [], canPin: !!(me.moderator && me.twoStep), canAsk: true, start: comments, saveTo,
    onCount: n => { $("count").textContent = n ? " " + n : ""; },
  });
}
