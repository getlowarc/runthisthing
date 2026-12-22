import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { getMe, leave } from "./page.ts";
import { goTo, onSend } from "./send.ts";
import { tell } from "./tell.ts";

// Upgrade and Tip. Stripe's page takes the card, then sends you back to Settings or here
export default async (swap: Swap) => {
  const tip = location.pathname === "/tip";
  const [me, { data: { open } }] = await Promise.all([getMe(), api("/upgrade")]);
  if (me.paid && !tip) await leave("/settings#plan");
  swap(me);
  const form = document.querySelector<HTMLFormElement>("form.pay")!, b = form.querySelector(".can-load")!;
  if (location.search === "?thanks") tell("Thanks for the tip!", "good");
  else if (!open) tell(`Not ready yet. ${tip ? "Tips" : "Upgrades"} open soon.`, "info", { seconds: 0 });
  b.toggleAttribute("disabled", !open);

  const custom = form.querySelector<HTMLInputElement>("[name=custom]");
  if (custom) (form.onchange = () => { custom.disabled = !form.querySelector("[value=custom]:checked"); })();
  onSend(form, async get => {
    if (!tip && !me.name) return goTo("/account?next=/upgrade");
    const { data, error } = await (tip ? api("/upgrade/tip", { amount: get("custom") || get("amount") }) : api("/upgrade", { every: get("every") }));
    return data.url ? goTo(data.url) : { error };
  });

  const promo = document.querySelector<HTMLFormElement>("#promo");
  if (promo) onSend(promo, async get => {
    if (!me.name) return goTo("/account?next=/upgrade");
    const { error } = await api("/upgrade/promo", { code: get("code") });
    return error ? { error } : goTo("/settings#plan");
  });
};
