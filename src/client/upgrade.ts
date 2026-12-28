import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { cost, deal, forHow, money, prices, saving, type Every, type Promo } from "../promos.ts";
import { $, esc, getMe, leave } from "./page.ts";
import { ask, buttons } from "./popup.ts";
import { goTo, onSend } from "./send.ts";
import { tell } from "./tell.ts";

// Upgrade and Tip. Stripe's page takes the card, then sends you back to Settings or here
export default async (swap: Swap) => {
  const tip = location.pathname === "/tip";
  const [me, { data: { open } }] = await Promise.all([getMe(), api("/upgrade")]);
  if (me.paid && !tip) await leave("/settings#plan");
  swap(me);
  const form = document.querySelector<HTMLFormElement>("form.pay")!;
  if (location.search === "?thanks") tell("Thanks for the tip!", "good");
  else if (!open) tell(`Not ready yet. ${tip ? "Tips" : "Upgrades"} open soon.`, "info", { seconds: 0 });
  for (const part of document.querySelectorAll<HTMLButtonElement>(".pay > :is(fieldset, .can-load)")) part.disabled = !open;

  const custom = form.querySelector<HTMLInputElement>("[name=custom]");
  if (custom) (form.onchange = () => { custom.disabled = !form.querySelector("[value=custom]:checked"); })();
  let promo: Promo & { code: string } | undefined;
  onSend(form, async get => {
    if (!tip && !me.name) return goTo("/account?next=/upgrade");
    const { data, error } = await (tip ? api("/upgrade/tip", { amount: get("custom") || get("amount") }) : api("/upgrade", { every: get("every"), code: promo?.code }));
    return data.url ? goTo(data.url) : { error };
  });

  if (tip) return;
  const plans = [...form.querySelectorAll<HTMLInputElement>("[name=every]")], every = () => form.querySelector<HTMLInputElement>("[name=every]:checked")!.value as Every;
  const show = () => {
    for (const plan of plans) {
      const which = plan.value as Every, price = plan.parentElement!.querySelector("b")!, off = promo && (promo.every ?? which) === which;
      plan.disabled = !!promo && !off;
      if (off && promo!.every) plan.checked = true;
      price.innerHTML = off ? `<s>${money(prices[which])}</s> ${money(cost(promo!.percent, which))}` : money(prices[which]);
      const save = plan.parentElement!.querySelector<HTMLElement>(".pay-save")!, percent = saving(which, off ? promo!.percent : 0);
      save.textContent = `Save ${percent}%`;
      save.hidden = plan.disabled || percent < 1;
    }
    $("deal").hidden = !promo;
    $("promo-box").hidden = !!promo;
    if (promo) $("deal").querySelector("p")!.textContent = deal(promo, every());
  };
  form.onchange = show;
  $("deal").querySelector("button")!.onclick = () => { promo = undefined; show(); };

  onSend($("promo") as HTMLFormElement, async get => {
    if (!me.name) return goTo("/account?next=/upgrade");
    const code = get("code").trim(), { data, error } = await api("/upgrade/promo", { code });
    if (error) return { error };
    const free = data.percent === 100, plan = (which: Every, name: string) => data.every && data.every !== which ? "" : `<p><b>${name}:</b> ${deal(data, which)}</p>`;
    void ask(`<h2>Promo Code</h2>${free ? `<p>Free ${forHow(data.months)}</p>` : plan("year", "Yearly") + plan("month", "Monthly")}${data.note ? `<p class="promo-note">${esc(data.note)}</p>` : ""}${buttons("Use It")}`, {
      save: async () => { if (free) return (await api("/upgrade/promo", { code, yes: true })).error; },
    }).then(yes => {
      if (!yes) return;
      if (free) return void goTo("/settings#plan");
      promo = { ...data, code };
      show();
    });
  });
};
