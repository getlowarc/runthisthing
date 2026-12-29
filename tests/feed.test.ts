import assert from "node:assert/strict";
import test from "node:test";
import { inOrder } from "../src/client/comments/score.ts";
import { feed, type Item } from "../src/client/news/feed.ts";

const now = Date.now();
const item = (by: string, hours: number, more: Partial<Item> = {}): Item => ({ by, at: new Date(now - hours * 3600000), up: 0, down: 0, ...more });

test("comments sort by Recent, Top and Trending, pinned first", () => {
  const all = [item("old hit", 200, { up: 50 }), item("rising", 3, { up: 5 }), item("new", 1), item("hated", 0, { down: 3 }), { ...item("pinned", 900), pinned: true }];
  const by = (sort: "Recent" | "Top" | "Trending") => inOrder(all, sort, now).map(c => c.by).join();
  assert.deepEqual([by("Recent"), by("Top"), by("Trending")], ["pinned,hated,new,rising,old hit", "pinned,old hit,rising,new,hated", "pinned,rising,old hit,new,hated"]);
});

test("Trending in News is what people like, with best friends on top, but not forever", () => {
  const all = [item("quiet", 1), item("loved", 2, { up: 50 }), item("fern", 40), item("fern", 100), item("hated", 1, { down: 9 })];
  const who = (best: string[]) => feed(all, best, now).map(p => p.by).join(" ");
  assert.match(who([]), /^loved quiet .*hated$/);
  assert.match(who(["fern"]), /^fern loved quiet /);
});
