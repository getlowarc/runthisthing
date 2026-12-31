// The courses in courses/. README.md in there says how to make one
import type { Goal } from "../goals.ts";
import { pass } from "../quizzes.ts";
import { api } from "./account/account.ts";
import { setMain } from "./editor/files.ts";

export type Lesson = { id: string; name: string; video?: string; quiz?: boolean; test?: boolean; project?: boolean };
export type Unit = { name: string; lessons: Lesson[] };
export type Course = { id: string; folder: string; name: string; order: number; version: string; updated: string; type?: string; picture?: string; units: Unit[]; lessons: Lesson[] };

/** Its icon, and what it's called on its own and when there are more */
export const kindOf = (l: Lesson) => l.quiz ? ["help-circle", "Quiz", "quizzes"] as const : l.test ? ["clipboard-check", "Test", "tests"] as const : l.project ? ["hammer", "Project", "projects"] as const : l.video ? ["player-play", "Video", "videos"] as const : ["file-text", "Article", "articles"] as const;

// the made-up ones in tests/ never go on the real site
const test = import.meta.env.DEV;
const found = { ...import.meta.glob<Course>("../../courses/*/course.json", { eager: true, import: "default" }), ...test && import.meta.glob<Course>("../../tests/courses/*/course.json", { eager: true, import: "default" }) };
const texts = { ...import.meta.glob<string>("../../courses/*/*.md", { query: "?raw", import: "default" }), ...test && import.meta.glob<string>("../../tests/courses/*/*.md", { query: "?raw", import: "default" }) };
const pictures = { ...import.meta.glob<string>("../../courses/*/*.{png,jpg,webp,gif,svg}", { eager: true, query: "?url", import: "default" }), ...test && import.meta.glob<string>("../../tests/courses/*/*.{png,jpg,webp,gif,svg}", { eager: true, query: "?url", import: "default" }) };
const codes = { ...import.meta.glob<string>("../../courses/*/*/**/*", { query: "?raw", import: "default" }), ...test && import.meta.glob<string>("../../tests/courses/*/*/**/*", { query: "?raw", import: "default" }) };
const goals = { ...import.meta.glob<Goal[]>("../../courses/*/*.ts", { import: "default" }), ...test && import.meta.glob<Goal[]>("../../tests/courses/*/*.ts", { import: "default" }) };

export const courses = Object.entries(found).map(([path, course]): Course => {
  const folder = path.slice(0, -"course.json".length);
  return { ...course, id: folder.split("/").at(-2)!, folder, lessons: course.units.flatMap(u => u.lessons) };
}).sort((a, b) => a.order - b.order);

/** The ids of the lessons you finished in each course, and your best scores */
export const getProgress = async () => {
  const { data, error } = await api("/progress"), all = error ? [] : data as { course: string; lesson: string; score: number | null }[];
  const mine = (course: Course, l: Lesson) => all.find(p => p.course === course.id && p.lesson === l.id);
  return {
    finished: (course: Course) => new Set(course.lessons.filter(l => { const p = mine(course, l); return p && (!l.test || (p.score ?? 0) >= pass); }).map(l => l.id)),
    best: (course: Course, l: Lesson) => mine(course, l)?.score ?? undefined,
  };
};

/** The name of the lesson a comment is on */
export const lessonName = (at: string) => { const [id, part] = at.split("."); return courses.find(c => c.id === id)?.lessons.find(l => l.id === part)?.name ?? "A lesson"; };

export const picture = (course: Course, file = course.picture) => file && pictures[course.folder + file];
/** The files of an example, like ball/. It runs index.html, or the one called main */
export const filesOf = async (course: Course, folder: string) => {
  const at = course.folder + folder, files = new Map(await Promise.all(Object.entries(codes).filter(([path]) => path.startsWith(at)).map(async ([path, get]) => [path.slice(at.length), await get()] as const)));
  return setMain(files, files.has("index.html") ? undefined : [...files.keys()].find(path => path.startsWith("main.")));
};
/** The tasks for a project, or for an example like ball/ */
export const goalsOf = async (course: Course, name: string) => await goals[`${course.folder}${name}.ts`]?.();
export const textOf = async (course: Course, lesson: Lesson) => await texts[`${course.folder}${lesson.id}.md`]?.() ?? "";
