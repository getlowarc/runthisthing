// Asks again when the Terms change a lot. See terms.ts
import { terms } from "../terms.ts";
import { call } from "./account/account.ts";

let box: HTMLDialogElement | undefined;
const close = () => { box?.remove(); box = undefined; };

export default (ask: boolean) => {
  if (!ask) return close();
  if (box) return;
  const mine = box = document.createElement("dialog");
  mine.className = "ask";
  mine.id = "agree";
  mine.setAttribute("aria-labelledby", "agree-title");
  mine.innerHTML = `<form>
    <p id="agree-title"><b>Our Terms changed</b></p>
    <p>Read the <a href="/legal#terms" target="_blank">Terms</a> and <a href="/legal#privacy" target="_blank">Privacy Policy</a></p>
    <p class="account-error" role="alert"></p>
    <a class="btn" href="/settings"><span>Settings</span></a>
    <button type="button" class="btn btn-second"><span>Sign out</span></button>
    <button class="btn btn-main can-load"><span>I agree</span></button>
  </form>`;
  const said = mine.querySelector("[role=alert]")!, b = mine.querySelector(".btn-main")!;
  mine.querySelector("form")!.onsubmit = async e => {
    e.preventDefault();
    if (b.classList.contains("is-loading")) return;
    b.classList.add("is-loading");
    const { error } = await call("/me/agree", { terms });
    b.classList.remove("is-loading");
    if (error) said.textContent = error;
    else close();
  };
  mine.querySelector<HTMLElement>(".btn-second")!.onclick = async () => {
    const { error } = await call("/auth/sign-out", {});
    if (error) said.textContent = error;
    else location.href = "/account";
  };
  mine.onclose = () => { if (mine.isConnected) mine.showModal(); }; // Escape
  document.body.append(mine);
  mine.showModal();
};
