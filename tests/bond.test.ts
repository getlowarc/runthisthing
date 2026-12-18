import assert from "node:assert/strict";
import test from "node:test";
import { best, followItems, followWord, friends, status, strangers, toggle, type Bond } from "../src/client/people/bond.ts";

test("following each other makes you friends", () => {
  assert.equal(followWord({ you: 0, them: 1 }), "Follow back");
  const b = toggle({ you: 0, them: 1 });
  assert.ok(friends(b) && !best(b));
  assert.equal(status(b), "Friends");
  assert.ok(!friends(toggle(strangers)));
});

test("best friends takes both of you", () => {
  let b: Bond = { you: 1, them: 1 };
  const press = (label: string) => followItems(b, to => b = to).find(([l]) => l === label)![1]();
  press("Best friends");
  assert.ok(!best(b));
  assert.ok(best({ ...b, them: 2 }));
  press("Undo best friends");
  assert.deepEqual(b, { you: 1, them: 1 });
  assert.equal(followItems({ you: 1, them: 0 }, () => {}).length, 1);
});

test("unfollowing ends best friends for both", () => {
  assert.deepEqual(toggle({ you: 2, them: 2 }), { you: 0, them: 1 });
});
