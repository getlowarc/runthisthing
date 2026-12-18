// Picks what goes in your News feed, and in what order
import { score, type Scored } from "../comments/score.ts";

export type Item = Scored & {
  by: string;
  byNick?: string;
  at: Date;
  from?: "site";
  did?: string;
  where?: { name: string; url: string }; // only on comments, links to the comment
  toYou?: boolean; // a follow, a reply, a thread you're in, a comment on something you made, or a post from your team. Shows no matter who did it
};

const heat = (p: Item, now: number) => (score(p) - 1) / ((now - +p.at) / 3600000 + 2) ** 1.5;

// TODO: this moves to the server, which shouldn't have to look at every post ever made
export function feed<T extends Item>(all: T[], following: string[], user?: string, best: string[] = [], now = Date.now()): T[] {
  const known = new Set(following);
  const first = (p: T) => +(best.includes(p.by) && now - +p.at < 3 * 86400000);
  const yours = all.filter(p => p.from === "site" || p.toYou || (known.has(p.by) && !p.where) || (p.by === user && !p.did)).sort((a, b) => first(b) - first(a) || +b.at - +a.at);
  const others = all.filter(p => !p.did && !yours.includes(p)).sort((a, b) => heat(b, now) - heat(a, now));

  // one post from someone new after every 4, then whatever is left once you've seen everything
  const out: T[] = [];
  yours.forEach((p, i) => {
    out.push(p);
    if (i % 4 === 3 && others.length) out.push(others.shift()!);
  });
  return [...out, ...others];
}
