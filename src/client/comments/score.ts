export type Scored = { up: number; down: number; vote?: 1 | -1 };
export const score = (c: Scored) => 1 + c.up - c.down + (c.vote ?? 0); // everything starts with one
/** For Trending. Votes count less as it gets older */
export const heat = (c: Scored & { at: Date }, now: number) => (score(c) - 1) / ((now - +c.at) / 3600000 + 2) ** 1.5;
type Kept = Scored & { id: string; reported?: boolean; blocked?: boolean; fresh?: boolean };
/** Puts in what others changed. Votes stay how they were, so nothing moves while you're reading, and so does what you opened up. writing is whether you'd lose words */
export const mixIn = <T extends Kept>(old: T[], now: T[], writing: (id: string) => boolean): T[] => {
  const had = new Map(old.map(c => [c.id, c])), has = new Set(now.map(c => c.id));
  return [...now.map(c => {
    const was = had.get(c.id);
    return was ? { ...c, vote: was.vote, up: was.up, down: was.down, reported: was.reported, blocked: was.blocked, fresh: was.fresh } : { ...c, fresh: true };
  }), ...old.filter(c => !has.has(c.id) && writing(c.id))];
};
type Sort = "Recent" | "Top" | "Trending";
export const sorts: Sort[] = ["Recent", "Top", "Trending"];
/** Pinned ones first, then by sort, and newest first when it's a tie */
export const inOrder = <T extends Scored & { at: Date; pinned?: boolean }>(all: T[], sort: Sort, now = Date.now()) => all.toSorted((a, b) =>
  +!!b.pinned - +!!a.pinned || (sort === "Top" ? score(b) - score(a) : sort === "Trending" ? heat(b, now) - heat(a, now) : 0) || +b.at - +a.at);
