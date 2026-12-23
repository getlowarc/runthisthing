// Asks again when the Terms change a lot. See terms.ts
import { terms } from "../terms.ts";
import { call } from "./account/account.ts";
import { $ } from "./page.ts";
import { ask } from "./popup.ts";
import { goTo, send } from "./send.ts";

export default async function agree() {
  if ($("agree")) return;
  const done = await ask(`<h2>Our Terms Changed</h2>
    <p>Read the <a href="/legal#terms" target="_blank">Terms</a> and <a href="/legal#privacy" target="_blank">Privacy Policy</a></p>
    <a class="btn" href="/settings"><span>Settings</span></a>
    <button type="button" class="btn btn-second can-load"><span>Sign Out</span></button>
    <button class="btn btn-main can-load" value="yes"><span>I Agree</span></button>`, {
    save: async () => (await call("/me/agree", { terms })).error,
    fill: box => {
      box.id = "agree";
      const out = box.querySelector<HTMLElement>(".btn-second")!;
      out.onclick = () => send(out, async () => {
        const { error } = await call("/auth/sign-out", {});
        return error ? { error } : goTo("/account");
      });
    },
  });
  if (!done) void agree(); // Escape
}
