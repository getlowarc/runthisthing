// The dev page. The server checks who's asking too, see routes/dev.ts
import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { $, getMe, leave } from "./page.ts";
import { sure } from "./popup.ts";
import { button, make } from "./program/parts.ts";
import { onSend } from "./send.ts";
import { tell } from "./tell.ts";
import { again } from "./visit.ts";

export default async (swap: Swap) => {
  const me = await getMe();
  if (!me.dev) await leave("/404");
  const { data, error } = await api("/dev/promos");
  swap(me);

  onSend($("add"), get => api("/dev/promos", { code: get("code") }), again);
  if (tell(error)) return;
  $("promos").replaceChildren(...data.map((p: { code: string; created: number; used: number }) => {
    const row = make("div", "setting"), top = make("div", "setting-top"), words = make("div");
    words.append(make("h3", "promo-code", p.code), make("p", "quiet", `Used ${p.used} ${p.used === 1 ? "time" : "times"} · Up since ${new Date(p.created).toLocaleDateString(undefined, { dateStyle: "long" })}`));
    const down = button("Take down", "btn-second", async () => {
      if (await sure("Take down this code? People who used it keep their upgrade.", "Take down", { save: async () => (await api("/dev/promos", { code: p.code }, "DELETE")).error })) again();
    });
    top.append(words, down);
    row.append(top);
    return row;
  }));
};
