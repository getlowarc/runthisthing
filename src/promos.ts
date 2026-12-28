// Promo codes: what they take off, for the server and the pages
export type Every = "month" | "year";
export type Promo = { percent: number; months: number | null; every: Every | null; note: string };

/** Change these in Stripe and pages/upgrade.html too */
export const prices = { year: 1500, month: 200 };
export const money = (cents: number) => "$" + (cents % 100 ? (cents / 100).toFixed(2) : cents / 100);
export const cost = (percent: number, every: Every) => Math.round(prices[every] * (100 - percent) / 100);

/** How many payments it covers. Yearly only pays once a year, so it's rounded up to whole years */
export const covers = (months: number, every: Every) => every === "year" ? Math.ceil(months / 12) : months;
export const forHow = (n: number | null, every: Every = "month") => n ? `for ${n} ${every}${n === 1 ? "" : "s"}` : "for good";
/** "$5 a year for 1 year, then $10 a year" */
export const deal = ({ percent, months }: Promo, every: Every) =>
  `${money(cost(percent, every))} a ${every} ${forHow(months && covers(months, every), every)}${months ? `, then ${money(prices[every])} a ${every}` : ""}`;

/** How much less it is than paying monthly without a code, in percent. Rounded down, so it never says too much. percent is what a code takes off */
export function saving(every: Every, percent = 0) {
  const full = prices.month * (every === "year" ? 12 : 1);
  return Math.floor((full - cost(percent, every)) * 100 / full);
}

const least = 50, most = (every: Every) => Math.floor(100 - least / prices[every] * 100); // Stripe can't charge less than 50 cents
const whole = (n: unknown, most: number) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= most;
/** What's wrong with it, if anything */
export function promoError({ percent, months, every }: { percent?: unknown; months?: unknown; every?: unknown }) {
  if (!whole(percent, 100)) return "Percent off is 1 to 100.";
  if (months !== null && !whole(months, 120)) return "Months are 1 to 120.";
  if (![null, "month", "year"].includes(every as null)) return "Pick a plan.";
  if (percent === 100) return;
  if (percent as number > most("year")) return `Stripe can't charge less than 50 cents. Use ${most("year")}% or less, or 100%.`;
  if (every !== "year" && percent as number > most("month")) return `Stripe can't charge less than 50 cents, so over ${most("month")}% off has to be yearly only.`;
}
