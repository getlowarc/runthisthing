// Trending in News. The server already picked whose posts are in it
import { heat, type Scored } from "../comments/score.ts";

export type Item = Scored & {
  by: string;
  byNick?: string;
  at: Date;
  from?: "site";
  did?: string;
  where?: { name: string; url: string }; // only on comments, links to the comment
};

/** What people like right now, with new posts from your best friends on top */
export function feed<T extends Item>(all: T[], best: string[], now = Date.now()): T[] {
  const first = (p: T) => +(best.includes(p.by) && now - +p.at < 3 * 86400000);
  return all.toSorted((a, b) => first(b) - first(a) || heat(b, now) - heat(a, now));
}
