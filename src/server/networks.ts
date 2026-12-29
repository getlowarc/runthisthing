// Keeps one internet connection from making a ton of accounts
import type { D1Database } from "@cloudflare/workers-types";

const day = 86400000;
export const mostSignUps = 20; // a whole school can share one, so it can't be too low

/** The connection an IP address is on. Each home gets a whole block of the long ones, so only the first half counts */
export function networkOf(ip: string) {
  const short = /(\d+\.){3}\d+$/.exec(ip)?.[0];
  if (short || !ip.includes(":")) return short ?? ip;
  const [left = "", right] = ip.split("::"), start = left.split(":").filter(Boolean), end = right?.split(":").filter(Boolean) ?? [];
  const all = [...start, ...Array(Math.max(0, 8 - start.length - end.length)).fill("0"), ...end];
  return all.slice(0, 4).map(part => parseInt(part, 16).toString(16)).join(":") + "::";
}

export const networks = (db: D1Database) => ({
  /** Says why there can't be a new account, or counts it when it's getting made */
  async signUp(ip: string | null | undefined, make: boolean, now = Date.now()): Promise<"blocked" | "many" | undefined> {
    if (!ip) return;
    const network = networkOf(ip), room = `(SELECT count(*) FROM sign_ups WHERE network = ?1 AND created > ?2 - ${day}) < ${mostSignUps}`;
    if (await db.prepare("SELECT 1 FROM blocked_networks WHERE network = ? AND until > ?").bind(network, now).first()) return "blocked";
    if (!await db.prepare(make ? `INSERT INTO sign_ups SELECT ?1, ?2 WHERE ${room} RETURNING 1` : `SELECT 1 WHERE ${room}`).bind(network, now).first()) return "many";
  },
  /** The one someone last signed in from */
  async last(person: string) {
    const found = await db.prepare(`SELECT ipAddress AS ip FROM session WHERE userId = ? AND ipAddress <> '' ORDER BY createdAt DESC LIMIT 1`).bind(person).first<{ ip: string }>();
    return found && networkOf(found.ip);
  },
});
