// Upgrading. Stripe takes the money and tells us at /api/stripe, then people.paid says until when
import type { D1Database } from "@cloudflare/workers-types";
import { Router, type Request, type RequestHandler } from "express";
import { covers, prices, type Every, type Promo } from "../../promos.ts";

type Setup = { site: string; key?: string; hook?: string };
type Stripe = (path: string, body?: Record<string, string>, method?: string) => Promise<any>;

const stripeWith = (key = ""): Stripe => async (path, body, method = body ? "POST" : "GET") => {
  const res = await fetch("https://api.stripe.com/v1/" + path, {
    method, body: body && new URLSearchParams(body),
    headers: { Authorization: "Bearer " + key, "Stripe-Version": "2026-12-16.endive", ...body && { "Content-Type": "application/x-www-form-urlencoded" } },
  });
  const data = await res.json() as any;
  if (!res.ok) throw Object.assign(new Error(`Stripe ${res.status}: ${data?.error?.message}`), { status: res.status });
  return data;
};

/** Stripe's Stripe-Signature header: an HMAC of "t.body", at most 5 minutes old */
export async function signed(body: string, header: string, secret: string, now = Date.now()) {
  const parts = header.split(","), t = parts.find(p => p.startsWith("t="))?.slice(2) ?? "";
  if (!secret || !/^\d+$/.test(t) || Math.abs(now / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  for (const p of parts) {
    if (!/^v1=[0-9a-f]{64}$/.test(p)) continue;
    if (await crypto.subtle.verify("HMAC", key, Buffer.from(p.slice(3), "hex"), new TextEncoder().encode(`${t}.${body}`))) return true;
  }
  return false;
}

const live = ["active", "trialing", "past_due"];
/** Reads the subscription from Stripe instead of trusting the event, so old or repeated events can't undo newer ones */
const sync = async (db: D1Database, stripe: Stripe, id: string) => {
  const sub = await stripe("subscriptions/" + id);
  if (!sub.metadata?.person) return; // made somewhere else, like the Dashboard
  if (!live.includes(sub.status)) return void await db.prepare("UPDATE people SET paid = iif(promo IS NULL, 0, paid), subscription = NULL WHERE subscription = ?").bind(id).run();
  const { meta } = await db.prepare("UPDATE people SET paid = iif(promo IS NULL, ?, paid), subscription = ?, customer = ? WHERE id = ? AND (subscription IS NULL OR subscription = ? OR paid <= ?)").bind(sub.items.data[0].current_period_end * 1000, id, sub.customer, sub.metadata?.person ?? "", id, Date.now()).run();
  if (!meta.changes) await stripe("subscriptions/" + id, undefined, "DELETE"); // their account is gone, or they paid in two tabs
  else if (sub.metadata.promo) await db.prepare("INSERT OR IGNORE INTO promo_uses VALUES (?, ?)").bind(sub.metadata.promo, sub.metadata.person).run();
};
/** Refunds and disputes end it right away */
const stop = async (stripe: Stripe, customer: unknown) => {
  if (typeof customer !== "string") return;
  for (const sub of (await stripe(`subscriptions?customer=${customer}`)).data) await stripe("subscriptions/" + sub.id, undefined, "DELETE");
};

export const webhook = (db: D1Database, { key, hook = "" }: Setup): RequestHandler => async (req, res) => {
  const body = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : "";
  if (!await signed(body, req.get("stripe-signature") ?? "", hook)) return void res.status(400).json({ error: "Bad signature." });
  const { type, data: { object: o } } = JSON.parse(body), stripe = stripeWith(key);
  if (type === "checkout.session.completed" && o.subscription) await sync(db, stripe, o.subscription);
  else if (type.startsWith("customer.subscription.")) await sync(db, stripe, o.id);
  else if (type === "charge.refunded" && o.refunded || type === "charge.dispute.created") await stop(stripe, o.customer ?? (o.charge && (await stripe("charges/" + o.charge)).customer));
  res.json({}); // anything that throws gets a 500, and Stripe tries again later
};

/** Subscriptions of deleted accounts */
export async function cancelLeft(db: D1Database, key?: string) {
  if (!key) return;
  const stripe = stripeWith(key), { results } = await db.prepare("SELECT subscription FROM cancels").all<{ subscription: string }>();
  for (const { subscription } of results) {
    try { await stripe("subscriptions/" + subscription, undefined, "DELETE"); } catch (error: any) { if (!(error.status >= 400 && error.status < 500)) continue; } // already gone is fine
    await db.prepare("DELETE FROM cancels WHERE subscription = ?").bind(subscription).run();
  }
}

export function payments(db: D1Database, userId: (req: Request) => Promise<string | undefined>, { site, key }: Setup) {
  const router = Router(), stripe = stripeWith(key);

  // ponytail: a use counts once they've paid, so people paying at the same time can go a little past the most uses
  const promoFor = async (me: string, code: string) => {
    const p = await db.prepare(`SELECT c.percent, c.months, c.every, c.note, c.ends <= ?3 AS ended, c.uses <= (SELECT count(*) FROM promo_uses WHERE code = c.code) AS gone,
        EXISTS (SELECT 1 FROM promo_uses WHERE code = c.code AND person = p.id) AS used, c.fresh AND (p.paid > 0 OR p.customer IS NOT NULL OR EXISTS (SELECT 1 FROM promo_uses WHERE person = p.id)) AS old
      FROM promos c, people p WHERE c.code = ?2 AND p.id = ?1`).bind(me, code, Date.now()).first<Promo & Record<"ended" | "gone" | "used" | "old", number>>();
    const error = !p ? "That code doesn't work." : p.used ? "You already used that code." : p.ended ? "That code ended." : p.gone ? "That code is all used up." : p.old ? "That code is only for people who haven't upgraded before." : "";
    return { error, promo: error ? undefined : { percent: p!.percent, months: p!.months, every: p!.every, note: p!.note } as Promo };
  };
  /** Codes that take off the same share one coupon. It might be there already, and that's a 400 */
  const coupon = async ({ percent, months }: Promo, every: Every) => {
    const n = months && covers(months, every) * (every === "year" ? 12 : 1), id = `off-${percent}-${n ? `${every}-${n}` : "forever"}`;
    await stripe("coupons", { id, percent_off: String(percent), name: `${percent}% off`, duration: n ? "repeating" : "forever", ...n && { duration_in_months: String(n) } }).catch(error => { if (error.status !== 400) throw error; });
    return id;
  };

  router.get("/", (_req, res) => { res.json({ open: !!key }); });

  router.post("/", async (req, res) => {
    const me = await userId(req);
    if (!me) return void res.status(401).json({ error: "Sign in first." });
    if (!key) return void res.status(503).json({ error: "Upgrades aren't open yet." });
    const who = await db.prepare(`SELECT p.paid, p.customer, u.email FROM people p JOIN "user" u ON u.id = p.id WHERE p.id = ?`).bind(me).first<{ paid: number; customer: string | null; email: string }>();
    if (!who) return void res.status(403).json({ error: "Pick a username first." });
    if (who.paid > Date.now()) return void res.status(409).json({ error: "You're already upgraded." });
    const every = req.body?.every === "month" ? "month" : "year", code = req.body?.code ? String(req.body.code).trim() : "";
    const { promo, error } = code ? await promoFor(me, code) : {};
    if (error || promo?.percent === 100) return void res.status(400).json({ error: error || "That code doesn't need paying." });
    if (promo?.every && promo.every !== every) return void res.status(400).json({ error: `That code only works ${promo.every}ly.` });
    const [price] = (await stripe(`prices?active=true&lookup_keys[]=upgrade_${every}`)).data;
    if (price?.unit_amount !== prices[every]) throw new Error(`upgrade_${every} in Stripe isn't ${prices[every]} cents`); // never charge something the page didn't say
    const session = await stripe("checkout/sessions", {
      mode: "subscription", "line_items[0][price]": price.id, "line_items[0][quantity]": "1", "managed_payments[enabled]": "true",
      success_url: site + "/settings?session={CHECKOUT_SESSION_ID}", cancel_url: site + "/upgrade", client_reference_id: me, "subscription_data[metadata][person]": me,
      ...promo && { "discounts[0][coupon]": await coupon(promo, every), "subscription_data[metadata][promo]": code },
      expires_at: String(Math.floor(Date.now() / 1000) + 1800), // half an hour, so an old tab can't pay twice
      ...who.customer ? { customer: who.customer } : { customer_email: who.email },
    });
    res.json({ url: session.url });
  });

  // no Managed Payments, since that's only for digital products
  router.post("/tip", async (req, res) => {
    if (!key) return void res.status(503).json({ error: "Tips aren't open yet." });
    const cents = Math.round(Number(req.body?.amount) * 100);
    if (!(cents >= 100 && cents <= 50000)) return void res.status(400).json({ error: "Tips are $1 to $500." });
    const session = await stripe("checkout/sessions", {
      mode: "payment", "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "usd", "line_items[0][price_data][unit_amount]": String(cents),
      "line_items[0][price_data][product_data][name]": "Tip for RunThisThing", success_url: site + "/tip?thanks", cancel_url: site + "/tip",
    });
    res.json({ url: session.url });
  });

  // says what a code gives. With yes it uses it, if it's free. The rest get used when they pay. Codes get put up on the dev page
  router.post("/promo", async (req, res) => {
    const me = await userId(req), code = String(req.body?.code).trim(), now = Date.now();
    const who = await db.prepare("SELECT paid > ? OR subscription IS NOT NULL AS has FROM people WHERE id = ?").bind(now, me ?? "").first<{ has: number }>();
    if (!who) return void res.status(401).json({ error: "Sign in first." });
    if (who.has) return void res.status(409).json({ error: "You're already upgraded." });
    const { promo, error } = await promoFor(me!, code);
    if (!promo) return void res.status(404).json({ error });
    if (promo.percent < 100 && !key) return void res.status(503).json({ error: "Upgrades aren't open yet." });
    if (promo.percent < 100 || req.body.yes !== true) return void res.json(promo);
    const until = promo.months ? new Date(now).setMonth(new Date(now).getMonth() + promo.months) : 8640000000000000;
    const [, { meta }] = await db.batch([
      db.prepare("INSERT OR IGNORE INTO promo_uses SELECT code, ?2 FROM promos WHERE code = ?1 AND (uses IS NULL OR uses > (SELECT count(*) FROM promo_uses WHERE code = ?1))").bind(code, me),
      db.prepare("UPDATE people SET paid = ?4, promo = iif(?5, ?1, promo) WHERE id = ?2 AND paid <= ?3 AND subscription IS NULL AND EXISTS (SELECT 1 FROM promo_uses WHERE code = ?1 AND person = ?2)").bind(code, me, now, until, +!promo.months),
    ]) as [unknown, { meta: { changes: number } }];
    if (!meta.changes) return void res.status(409).json({ error: "That code is all used up." });
    res.json(promo);
  });

  // back from paying. Stripe's event might not be here yet
  router.post("/done", async (req, res) => {
    const me = await userId(req), id = String(req.body?.session);
    if (!me || !key || !/^cs_\w+$/.test(id)) return void res.status(400).json({ error: "That didn't work." });
    const session = await stripe("checkout/sessions/" + id);
    if (session.client_reference_id === me && session.subscription) await sync(db, stripe, session.subscription);
    res.json({});
  });

  const mine = async (req: Request) => {
    const who = await db.prepare("SELECT subscription FROM people WHERE id = ?").bind(await userId(req) ?? "").first<{ subscription: string | null }>();
    const sub = who?.subscription && key ? await stripe("subscriptions/" + who.subscription) : null;
    return sub && live.includes(sub.status) ? sub : null;
  };

  // Stripe's page sets cancel_at, and canceling here sets cancel_at_period_end
  router.get("/plan", async (req, res) => {
    const sub = await mine(req);
    if (!sub) return void res.json({});
    const { price, current_period_end } = sub.items.data[0], ending = !!(sub.cancel_at || sub.cancel_at_period_end), failing = sub.status === "past_due";
    // with a promo the next payment can be less, and only Stripe knows
    const cents = sub.metadata?.promo && !ending && !failing ? (await stripe("invoices/create_preview", { subscription: sub.id })).total_excluding_tax : price.unit_amount;
    res.json({ cents, every: price.recurring.interval, until: (sub.cancel_at ?? current_period_end) * 1000, ending, failing });
  });

  router.post("/cancel", async (req, res) => {
    const sub = await mine(req);
    if (!sub) return void res.status(404).json({ error: "There's nothing to cancel." });
    const path = "subscriptions/" + sub.id;
    if (req.body?.keep === true) await stripe(path, sub.cancel_at_period_end ? { cancel_at_period_end: "false" } : { cancel_at: "" });
    else if (sub.status === "past_due") await stripe(path, undefined, "DELETE"); // or Stripe would keep trying their card
    else if (!sub.cancel_at) await stripe(path, { cancel_at_period_end: "true" });
    await sync(db, stripe, sub.id);
    res.json({});
  });

  // Stripe's own page for changing the card and receipts
  router.post("/manage", async (req, res) => {
    const who = await db.prepare("SELECT customer FROM people WHERE id = ?").bind(await userId(req) ?? "").first<{ customer: string | null }>();
    if (!who?.customer || !key) return void res.status(404).json({ error: "There's nothing to manage." });
    res.json({ url: (await stripe("billing_portal/sessions", { customer: who.customer, return_url: site + "/settings" })).url });
  });

  return router;
}
