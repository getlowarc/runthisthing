// The dev page. The server checks who's asking too, see routes/dev.ts
import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { forHow, type Promo } from "../promos.ts";
import { $, getMe, leave } from "./page.ts";
import { ask, buttons, sure } from "./popup.ts";
import { button, make } from "./program/parts.ts";
import { tell } from "./tell.ts";
import { needsTwoStep } from "./two-step.ts";
import { again } from "./visit.ts";

type Row = Promo & { code: string; created: number; used: number; ends: number | null; uses: number | null; fresh: number };
const day = (at: number) => new Date(at).toLocaleDateString(undefined, { dateStyle: "long" });

const newCode = () => ask(`<h2>New promo code</h2>
  <label>Code <input name="code" minlength="20" maxlength="200" pattern="\\S+" title="No spaces" autocomplete="off" autocapitalize="none" spellcheck="false" required></label>
  <div class="ask-row"><label>Percent off <input type="number" name="percent" min="1" max="100" value="100" required></label>
  <label>Plan <select name="every"><option value="">Yearly or monthly</option><option value="year">Yearly only</option><option value="month">Monthly only</option></select></label></div>
  <fieldset><legend>Lasts</legend>
    <label><input type="radio" name="lasts" value="good" checked>For good</label>
    <label><input type="radio" name="lasts" value="months">Some months</label></fieldset>
  <label>Months <input type="number" name="months" min="1" max="120" required></label>
  <div class="ask-row"><label>Code works until <input type="date" name="ends"></label>
  <label>Most uses <input type="number" name="uses" min="1" max="1000000" placeholder="No limit"></label></div>
  <label><input type="checkbox" name="fresh"> Only people who haven't upgraded before</label>
  <label>Note <textarea name="note" rows="2" maxlength="300"></textarea></label>
  ${buttons("Put up")}`, {
  fill: box => {
    const at = (name: string) => box.querySelector<HTMLInputElement>(`[name=${name}]`)!;
    (box.oninput = () => {
      at("every").disabled = at("percent").value === "100"; // there's nothing to pay
      at("months").disabled = at("months").parentElement!.hidden = at("lasts").checked; // the first one, For good
    })();
  },
  save: async get => (await api("/dev/promos", {
    code: get("code"), percent: Number(get("percent")), every: get("every") || null, months: Number(get("months")) || null, uses: Number(get("uses")) || null,
    ends: get("ends") ? new Date(get("ends") + "T23:59:59").getTime() : null, fresh: !!get("fresh"), note: get("note"),
  })).error,
});

export default async (swap: Swap) => {
  const me = await getMe();
  if (!me.dev) await leave("/404");
  const { data, error } = await api("/dev/promos");
  swap(me);
  if (!me.twoStep) return needsTwoStep();

  $("add").onclick = async () => { if (await newCode()) again(); };
  if (tell(error)) return;
  $("promos").replaceChildren(...data.map((p: Row) => {
    const row = make("div", "setting"), top = make("div", "setting-top"), words = make("div");
    words.append(make("h3", "promo-code", p.code), make("p", "", [p.percent === 100 ? "Free" : p.percent + "% off", forHow(p.months), p.every && p.every + "ly only", p.fresh && "only people who haven't upgraded before"].filter(Boolean).join(" · ")));
    if (p.note) words.append(make("p", "promo-note", p.note));
    words.append(make("p", "quiet", [`Used ${p.used}${p.uses ? " of " + p.uses : ""} ${(p.uses ?? p.used) === 1 ? "time" : "times"}`, "Up since " + day(p.created), p.ends && (p.ends < Date.now() ? "Ended " : "Until ") + day(p.ends)].filter(Boolean).join(" · ")));
    const down = button("Take down", "btn-second", async () => {
      if (await sure("Take down this code? People who used it keep what it gave them.", "Take down", { save: async () => (await api("/dev/promos", { code: p.code }, "DELETE")).error })) again();
    });
    top.append(words, down);
    row.append(top);
    return row;
  }));
};
