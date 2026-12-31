// Tells open tabs that something's new, and then they load it the normal way. Nothing about what happened gets sent.
// Everyone who's signed in has a room for notifications that all their tabs share, and each discussion has one. room.ts is the room
import type { D1Database } from "@cloudflare/workers-types";

let ring = (_room: string) => {};
export const useRooms = (to: typeof ring) => { ring = to; };

export const roomOf = (person: string) => "person " + person;
export const talkOf = (on: string, id: unknown) => `${on} ${id}`;

export const pokeTalk = (on: string, id: unknown) => ring(talkOf(on, id));
export const poke = (...people: (string | null | undefined)[]) => { for (const p of new Set(people)) if (p) ring(roomOf(p)); };
/** Everyone the SQL finds, in a column called person. Past 500, the rest find out the next time their tab checks */
export async function pokeAll(db: D1Database, sql: string, ...about: unknown[]) {
  try {
    const { results } = await db.prepare(`SELECT DISTINCT person FROM (${sql}) LIMIT 500`).bind(...about).all<{ person: string }>();
    poke(...results.map(r => r.person));
  } catch (error) { console.error(error); } // what they did still worked
}
