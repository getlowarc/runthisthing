// The courses in courses/. README.md in there says how to make one
import { api } from "./account/account.ts";

export type Lesson = { id: string; name: string; video?: string };
export type Course = { id: string; folder: string; name: string; order: number; picture?: string; lessons: Lesson[] };

// the made-up ones in tests/ never go on the real site
const test = import.meta.env.DEV;
const found = { ...import.meta.glob<Course>("../../courses/*/course.json", { eager: true, import: "default" }), ...test && import.meta.glob<Course>("../../tests/courses/*/course.json", { eager: true, import: "default" }) };
const texts = { ...import.meta.glob<string>("../../courses/*/*.md", { query: "?raw", import: "default" }), ...test && import.meta.glob<string>("../../tests/courses/*/*.md", { query: "?raw", import: "default" }) };
const pictures = { ...import.meta.glob<string>("../../courses/*/*.{png,jpg,webp,gif,svg}", { eager: true, query: "?url", import: "default" }), ...test && import.meta.glob<string>("../../tests/courses/*/*.{png,jpg,webp,gif,svg}", { eager: true, query: "?url", import: "default" }) };

export const courses = Object.entries(found).map(([path, course]): Course => {
  const folder = path.slice(0, -"course.json".length);
  return { ...course, id: folder.split("/").at(-2)!, folder };
}).sort((a, b) => a.order - b.order);

/** The ids of the lessons you finished in each course */
export const getFinished = async () => {
  const { data, error } = await api("/progress"), all = error ? [] : data as { course: string; lesson: string }[];
  return (course: Course) => new Set(all.filter(p => p.course === course.id && course.lessons.some(l => l.id === p.lesson)).map(p => p.lesson));
};

export const picture = (course: Course, file = course.picture) => file && pictures[course.folder + file];
export const textOf = async (course: Course, lesson: Lesson) => await texts[`${course.folder}${lesson.id}.md`]?.() ?? "";
