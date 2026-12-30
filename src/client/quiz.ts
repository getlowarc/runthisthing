// The questions on a quiz or test. Quizzes check each answer as you go, tests give you a score at the end
import { pass } from "../quizzes.ts";
import { api } from "./account/account.ts";
import type { Course, Lesson } from "./courses.ts";
import { renderInline, renderLesson } from "./docs.ts";
import { $, icon } from "./page.ts";
import { onSend, type Get } from "./send.ts";
import { again } from "./visit.ts";

export type Asked = { ask: string; choices: string[] }[];
export const bestText = (best?: number) => best === undefined ? "" : ` · Best: ${best}%`;
type Score = { right: number; of: number; score: number; best?: number };

export function showQuiz(box: HTMLElement, course: Course, lesson: Lesson, questions: Asked) {
  const at = `/quizzes/${course.id}/${lesson.id}`, picked: string[] = [];
  const text = (words: string) => renderLesson(words, course.id, () => undefined);
  const one = ({ ask, choices }: Asked[number], i: number) => `<div class="doc" id="ask-${i}">${text(ask)}</div>
    <fieldset aria-labelledby="ask-${i}">${choices.map((c, n) => `<label><input type="radio" name="${i}" value="${n}" required><span>${renderInline(c)}</span></label>`).join("")}</fieldset>`;
  const list = (inside: (q: string) => string) => `<ol class="questions">${questions.map((q, i) => `<li>${inside(one(q, i))}</li>`).join("")}</ol>`;
  const choice = (get: Get, i: number) => questions[i]!.choices[+get(String(i))]!;
  const sendAll = () => api(at, { choices: picked });

  const showScore = ({ right, of, score, best }: Score) => {
    $("best").textContent = bestText(best);
    const end = document.createElement("div");
    end.className = "quiz-end";
    end.role = "status";
    box.append(end);
    end.innerHTML = `<h2>${lesson.test ? `${score}%` : `${right} of ${of}`}</h2>
      <p>${lesson.test ? `${right} of ${of} right. ${score >= pass ? "You passed." : `You need ${pass}% to pass.`}` : ""}${best !== undefined && best > score ? ` Your best is ${best}%.` : ""}${best === undefined ? ` <a href="/account">Sign in</a> to save your scores.` : ""}</p>
      <button class="btn btn-second"><span>Try Again</span></button>`;
    end.querySelector("button")!.onclick = again;
    end.scrollIntoView({ block: "nearest" });
  };

  if (lesson.test) {
    box.innerHTML = `<form>${list(q => q)}<button class="btn btn-main can-load"><span>Submit</span></button></form>`;
    return onSend<{ error: string; data?: Score }>(box.querySelector("form")!, async get => {
      questions.forEach((_, i) => { picked[i] = choice(get, i); });
      return sendAll();
    }, ({ data }) => { box.replaceChildren(); showScore(data!); scrollTo(0, 0); });
  }

  box.innerHTML = list(q => `<form>${q}<button class="btn btn-second can-load"><span>Check</span></button></form>`);
  let left = questions.length;
  box.querySelectorAll("form").forEach((form, i) => onSend<{ error: string; right?: string; why?: string; score?: Score }>(form, async get => {
    picked[i] = choice(get, i);
    const { data, error } = await api(at + "/check", { question: i, choice: picked[i] });
    if (error || left > 1) return { error, ...data };
    const all = await sendAll(); // that was the last one
    return { error: all.error, ...data, score: all.data };
  }, ({ right, why, score }) => {
    const labels = form.querySelectorAll("label"), mark = (choice: string, good: boolean) => {
      const label = labels[questions[i]!.choices.indexOf(choice)]!;
      label.className = good ? "is-right" : "is-wrong";
      label.insertAdjacentHTML("beforeend", icon(good ? "circle-check" : "circle-x"));
    };
    mark(right!, true);
    if (picked[i] !== right) mark(picked[i]!, false);
    form.querySelector("fieldset")!.disabled = true;
    form.querySelector("button")!.outerHTML = `<div class="doc" role="status" tabindex="-1"><p><b>${picked[i] === right ? "Right!" : "Not quite."}</b></p>${why ? text(why) : ""}</div>`;
    form.querySelector<HTMLElement>("[role=status]")!.focus({ preventScroll: true });
    left--;
    if (score) showScore(score);
  }));
}
