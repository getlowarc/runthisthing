import assert from "node:assert/strict";
import test from "node:test";
import { inOrder } from "../src/client/comments/score.ts";
import { feed, type Item } from "../src/client/news/feed.ts";

const now = Date.now();
const item = (by: string, hours: number, more: Partial<Item> = {}): Item => ({ by, at: new Date(now - hours * 3600000), up: 0, down: 0, ...more });
const who = (all: Item[], following: string[], user?: string, best?: string[]) => feed(all, following, user, best, now).map(p => p.by).join(" ");

test("comments sort by Recent, Top and Trending, pinned first", () => {
  const all = [item("old hit", 200, { up: 50 }), item("rising", 3, { up: 5 }), item("new", 1), item("hated", 0, { down: 3 }), { ...item("pinned", 900), pinned: true }];
  const by = (sort: "Recent" | "Top" | "Trending") => inOrder(all, sort, now).map(c => c.by).join();
  assert.deepEqual([by("Recent"), by("Top"), by("Trending")], ["pinned,hated,new,rising,old hit", "pinned,old hit,rising,new,hated", "pinned,rising,old hit,new,hated"]);
});

test("people you follow come first, newest first", () => {
  assert.equal(who([item("stranger", 0, { up: 99 }), item("mossy", 5), item("fern", 1)], ["mossy", "fern"]), "fern mossy stranger");
});

test("one new person after every 4", () => {
  const all = [...Array.from({ length: 9 }, (_, i) => item("mossy", i)), item("liked", 1, { up: 9 }), item("new", 1), item("hated", 1, { down: 9 })];
  assert.equal(who(all, ["mossy"]), "mossy mossy mossy mossy liked mossy mossy mossy mossy new mossy hated");
});

test("best friends go on top, but not forever", () => {
  const all = [item("mossy", 1), item("fern", 40), item("fern", 100), item("mossy", 90)];
  assert.equal(who(all, ["mossy", "fern"], "me", ["fern"]), "fern mossy mossy fern");
});

test("activity only comes from people you follow", () => {
  const all = [item("mossy", 1, { did: "forked" }), item("stranger", 1, { did: "forked" }), item("me", 1, { did: "forked" })];
  assert.equal(who(all, ["mossy"], "me"), "mossy");
});

test("replies to you show even from people you don't follow", () => {
  assert.equal(who([item("stranger", 1, { did: "replied to you on", toYou: true })], []), "stranger");
});

test("comments only show if you're part of them", () => {
  const where = { name: "Pong", url: "#" };
  const all = [item("mossy", 1, { did: "commented on", where }), item("fern", 2, { did: "commented on", where, toYou: true })];
  assert.equal(who(all, ["mossy", "fern"]), "fern");
});

test("posts from the site reach everyone", () => {
  assert.equal(who([item("stranger", 1, { up: 99 }), item("RunThisThing", 200, { from: "site" })], []), "RunThisThing stranger");
});

test("following nobody shows what's popular", () => {
  assert.equal(who([item("old", 500, { up: 50 }), item("quiet", 1), item("loved", 2, { up: 50 })], []), "loved old quiet");
});
