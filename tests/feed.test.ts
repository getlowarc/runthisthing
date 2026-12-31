import assert from "node:assert/strict";
import test from "node:test";
import { inOrder, mixIn } from "../src/client/comments/score.ts";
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

test("live comments don't undo votes, close what you opened, or lose what you're writing", () => {
  const c = (id: string, more = {}): Parameters<typeof mixIn>[0][number] & { text: string } => ({ id, up: 0, down: 0, text: "old", ...more });
  const now = mixIn([c("1", { vote: 1, blocked: false }), c("2"), c("3")], [c("1", { text: "new", up: 4, blocked: true }), c("4")], id => id === "2");
  assert.deepEqual(now.map(x => [x.id, x.text, x.up, x.vote, x.blocked, !!x.fresh]), [["1", "new", 0, 1, false, false], ["4", "old", 0, undefined, undefined, true], ["2", "old", 0, undefined, undefined, false]]);
});
