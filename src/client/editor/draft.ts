// What you haven't saved yet, kept in your browser
export type Draft = { base: number; files: Record<string, string>; from?: Record<string, string> }; // from is what you changed, for making a fork or combining it with a newer save
export const keyFor = (id = "new") => "unsaved " + id;

export function readDraft(id?: string): Draft | undefined {
  try {
    const draft = JSON.parse(localStorage.getItem(keyFor(id))!);
    return draft?.files ? draft : undefined;
  } catch {}
}
