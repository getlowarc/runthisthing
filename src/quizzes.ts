/** right is one of the choices, word for word */
export type Question = { ask: string; choices: string[]; right: string; why?: string };
/** The score you need to finish a test */
export const pass = 80;

/** What's wrong with a quiz's file, if anything */
export const wrongWith = (questions: unknown) => {
  if (!Array.isArray(questions) || !questions.length) return "needs a list of questions";
  for (const [i, q] of questions.entries()) {
    const words = [q?.ask, q?.right, ...Array.isArray(q?.choices) ? q.choices : [], q?.why ?? "x"];
    if (words.some(w => typeof w !== "string" || !w.trim())) return `question ${i + 1} needs ask, choices and right`;
    if (q.choices.length < 2 || new Set(q.choices).size !== q.choices.length) return `question ${i + 1} needs at least 2 different choices`;
    if (!q.choices.includes(q.right)) return `question ${i + 1}'s right isn't one of its choices`;
  }
};
