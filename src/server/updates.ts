// Emails for when a part of the site goes down or comes back. Everything's in the uptime site's own storage:
// asked: is who we just sent a confirm link, new: is the link, to: is who gets emails, and id: is for their unsubscribe link
import type { KVNamespace } from "@cloudflare/workers-types";
import type { Email } from "./email.ts";
import { type changes, parts, type State } from "./uptime.ts";

type Send = (to: string, email: Email) => Promise<unknown>;
type Asked = { do?: unknown; email?: unknown; id?: unknown };
type Answer = { error?: string };

const words: Record<State, string> = { up: "Up", slow: "Degraded", down: "Down" }, colors: Record<State, string> = { up: "#0b7a3e", slow: "#f2b01e", down: "#c3242b" };
const hour = 3600;

/** Subscribing only sends a link, so nobody can sign up someone else. It gives the same answer for everyone, so nobody can find out who's subscribed */
export async function answer(kv: KVNamespace, asked: Asked, site: string, send: Send): Promise<Answer> {
  const email = typeof asked.email === "string" ? asked.email.trim().toLowerCase() : "", id = typeof asked.id === "string" ? asked.id : "";
  if (id) {
    if (!/^[\w-]{36}$/.test(id)) return { error: "That link doesn't look right." };
    if (asked.do === "confirm") {
      const to = await kv.get("new:" + id);
      if (!to) return { error: "That link is too old. Subscribe again for a new one." };
      if (!await kv.get("to:" + to)) await Promise.all([kv.put("id:" + id, to), kv.put("to:" + to, id, { metadata: { id } })]);
      return {};
    }
    const to = await kv.get("id:" + id);
    if (to) await Promise.all([kv.delete("id:" + id), kv.delete("to:" + to)]);
    return {};
  }
  if (email.length > 254 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) return { error: "That email doesn't look right." };
  if (asked.do === "unsubscribe") {
    const old = await kv.get("to:" + email);
    await Promise.all([kv.delete("to:" + email), kv.delete("asked:" + email), old && kv.delete("id:" + old)]);
    return {};
  }
  if (await kv.get("asked:" + email)) return {}; // they have a link already
  // ponytail: 50 new people an hour, so nobody can use this to fill inboxes. Raise it if that many ever want in
  if ((await kv.list({ prefix: "asked:", limit: 50 })).keys.length >= 50) return { error: "Too many people are subscribing right now. Try again in an hour." };
  const fresh = crypto.randomUUID();
  await Promise.all([kv.put("asked:" + email, "1", { expirationTtl: hour }), kv.put("new:" + fresh, email, { expirationTtl: 24 * hour })]);
  try {
    await send(email, { subject: "Confirm Your Email", before: "Confirm that you want an email when a part of RunThisThing goes down or comes back.", button: "Confirm Email", url: `${site}/?confirm=${fresh}`, after: "If this wasn't you, ignore it." });
  } catch (error) {
    console.error(error);
    await kv.delete("asked:" + email);
    return { error: "We couldn't send that email. Try again later." };
  }
  return {};
}

/** The email for some changes, with how every part is doing. It still needs an unsubscribe link */
export function statusEmail(news: ReturnType<typeof changes>["news"], found: Record<string, State>, site: string): Omit<Email, "stop"> {
  const one = news.length === 1 ? news[0]! : undefined;
  return {
    subject: one ? `${one.part} ${one.part.endsWith("s") ? "Are" : "Is"} ${one.to === "up" ? "Back Up" : words[one.to]}` : "RunThisThing Status Changed",
    before: news.map(n => `${n.part} went from ${words[n.from]} to ${words[n.to]}.`).join(" "),
    rows: Object.keys(parts).map(part => [part, words[found[part] ?? "up"], colors[found[part] ?? "up"]]),
    button: "View Uptime", url: site, after: "You're getting this because you subscribed to uptime emails.",
  };
}

/** Emails everyone who subscribed. One that doesn't go through doesn't stop the rest */
export async function sendAll(kv: KVNamespace, email: Omit<Email, "stop">, site: string, send: Send) {
  let cursor: string | undefined;
  do {
    const got = await kv.list<{ id: string }>({ prefix: "to:", cursor });
    for (let i = 0; i < got.keys.length; i += 10) for (const done of await Promise.allSettled(got.keys.slice(i, i + 10).map(k => send(k.name.slice(3), { ...email, stop: `${site}/?unsubscribe=${k.metadata!.id}` })))) {
      if (done.status === "rejected") console.error(done.reason);
    }
    cursor = got.list_complete ? undefined : got.cursor;
  } while (cursor);
}
