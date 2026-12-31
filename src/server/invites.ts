// Whether sign-ups are open, and invite codes for when they aren't. The dev page has both
import type { D1Database } from "@cloudflare/workers-types";
import { randomInt } from "node:crypto";

const letters = "BCDFGHJKLMNPQRSTVWXZ23456789"; // no vowels, so it can't spell anything
const split = (code: string) => code.replace(/(.{4})(?=.)/g, "$1-");
export const newInvite = () => split(Array.from({ length: 12 }, () => letters[randomInt(letters.length)]).join(""));
/** However they typed it */
export const cleanInvite = (code: unknown) => typeof code === "string" && code.length <= 50 ? split(code.toUpperCase().replace(/[^A-Z0-9]/g, "")) : "";

/** Only confirmed accounts count, so a typo in your email doesn't use it up */
export const usedBy = `(SELECT count(*) FROM "user" WHERE invite = i.code AND emailVerified = 1)`;

export const invites = (db: D1Database) => {
  const works = async (code: string) => !!code && !!await db.prepare(`SELECT 1 FROM invite_codes i WHERE code = ? AND uses > ${usedBy}`).bind(code).first();
  return {
    works,
    /** Whether anyone can sign up right now. Without its row, they can't */
    open: async () => !!await db.prepare("SELECT 1 FROM site WHERE sign_ups <= ?").bind(Date.now()).first(),
    /** Right before the account gets made. The oldest unconfirmed one makes room, so there are never more accounts than uses */
    async use(code: string) {
      if (!await works(code)) return false;
      await db.prepare(`DELETE FROM "user" WHERE id IN (SELECT id FROM "user" WHERE invite = ?1 AND emailVerified = 0 ORDER BY createdAt
        LIMIT max(0, 1 + (SELECT count(*) FROM "user" WHERE invite = ?1) - (SELECT uses FROM invite_codes WHERE code = ?1)))`).bind(code).run();
      return true;
    },
  };
};
