// status.runthisthing.com. Put it up with: npx wrangler deploy -c wrangler.status.jsonc
import type { KVNamespace, RateLimit, SendEmail } from "@cloudflare/workers-types";
import bellOff from "@tabler/icons/outline/bell-off.svg"; // wrangler.status.jsonc makes these text
import icon from "../../public/icon.svg";
import logo from "../../public/logo.svg";
import { asHtml, asText, type Email } from "./email.ts";
import { answer, sendAll, statusEmail } from "./updates.ts";
import { add, changes, checkAll, page, type Saved } from "./uptime.ts";

type Env = { TIMES: KVNamespace; EMAIL: SendEmail; LIMIT: RateLimit };
const site = "https://status.runthisthing.com";
const pictures: Record<string, string> = { "/icon.svg": icon, "/logo.svg": logo };
const read = (env: Env) => env.TIMES.get<Saved>("times", "json"); // one value holds every bad time
const safe = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" };
const cached = { ...safe, "Cache-Control": "public, max-age=60" };

const sender = (env: Env) => (to: string, email: Email) => env.EMAIL.send({
  from: { email: "noreply@runthisthing.com", name: "RunThisThing" }, to, subject: email.subject, text: asText(email), html: asHtml(email, "https://runthisthing.com"),
  // mail apps show their own unsubscribe button with these
  ...email.stop && { headers: { "List-Unsubscribe": `<${email.stop.replace("/?unsubscribe=", "/emails?id=")}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } },
});

export default {
  async fetch(req: Request, env: Env) {
    const { pathname, origin, searchParams } = new URL(req.url), picture = pictures[pathname];
    if (pathname === "/emails" && req.method === "POST") {
      const id = searchParams.get("id"), say = (what: object, status = 200) => Response.json(what, { status, headers: { ...safe, "Cache-Control": "no-store" } });
      if (!id && req.headers.get("Origin") !== origin) return say({ error: "That has to come from the site." }, 403);
      if (!(await env.LIMIT.limit({ key: req.headers.get("CF-Connecting-IP") ?? "" })).success) return say({ error: "That's too many tries. Wait a minute." }, 429);
      const asked = id ? { do: "unsubscribe", id } : await req.json().catch(() => null) as object | null;
      return say(await answer(env.TIMES, asked ?? {}, origin, sender(env)));
    }
    if (picture) return new Response(picture, { headers: { ...cached, "Content-Type": "image/svg+xml" } });
    if (pathname !== "/") return new Response("Nothing here.", { status: 404, headers: safe });
    return new Response(page(await read(env), Date.now(), bellOff), { headers: { ...cached, "Content-Type": "text/html; charset=utf-8" } });
  },
  async scheduled(_: unknown, env: Env) {
    const [saved, found] = await Promise.all([read(env), checkAll()]), { told, news } = changes(saved, found);
    await env.TIMES.put("times", JSON.stringify({ ...add(saved, found, Date.now()), told })); // first, so a problem with the emails can't send them twice
    if (news.length) await sendAll(env.TIMES, statusEmail(news, found, site), site, sender(env));
  },
};
