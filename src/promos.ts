// Promo codes: what they take off, for the server and the pages
export type Every = "month" | "year";
export type Promo = { percent: number; months: number | null; every: Every | null; note: string };

export const prices = { year: 1000, month: 100 };
export const money = (cents: number) => "$" + (cents % 100 ? (cents / 100).toFixed(2) : cents / 100);
export const cost = (percent: number, every: Every) => Math.round(prices[every] * (100 - percent) / 100);

/** How many payments it covers. Yearly only pays once a year, so it's rounded up to whole years */
export const covers = (months: number, every: Every) => every === "year" ? Math.ceil(months / 12) : months;
export const forHow = (n: number | null, every: Every = "month") => n ? `for ${n} ${every}${n === 1 ? "" : "s"}` : "for good";
/** "$5 a year for 1 year, then $10 a year" */
export const deal = ({ percent, months }: Promo, every: Every) =>
  `${money(cost(percent, every))} a ${every} ${forHow(months && covers(months, every), every)}${months ? `, then ${money(prices[every])} a ${every}` : ""}`;

const whole = (n: unknown, most: number) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= most;
/** What's wrong with it, if anything */
export function promoError({ percent, months, every }: { percent?: unknown; months?: unknown; every?: unknown }) {
  if (!whole(percent, 100)) return "Percent off is 1 to 100.";
  if (months !== null && !whole(months, 120)) return "Months are 1 to 120.";
  if (![null, "month", "year"].includes(every as null)) return "Pick a plan.";
  if (percent === 100) return;
  if (cost(percent as number, "year") < 50) return "Stripe can't charge less than 50 cents. Use 95% or less, or 100%.";
  if (every !== "year" && cost(percent as number, "month") < 50) return "Stripe can't charge less than 50 cents, so over 50% off has to be yearly only.";
}
