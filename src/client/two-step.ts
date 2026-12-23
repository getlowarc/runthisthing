// The two-step sign-in row in Settings
import { qrSvg } from "../qr.ts";
import { api } from "./account/account.ts";
import { $, esc } from "./page.ts";
import { ask, buttons, popup } from "./popup.ts";
import { button, make } from "./program/parts.ts";
import { tell } from "./tell.ts";

/** What went wrong, in our words */
export const codeError = (error: string, code: string) => ({
  INVALID_PASSWORD: "That password isn't right.", INVALID_CODE: "That code isn't right.", INVALID_BACKUP_CODE: "That code isn't right, or you already used it.",
  ACCOUNT_TEMPORARILY_LOCKED: "Too many wrong codes. Try again in 15 minutes.", TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: "Too many wrong codes. Sign in again.", INVALID_TWO_FACTOR_COOKIE: "That took too long. Sign in again.",
} as Record<string, string>)[code] ?? error;
export const codeBox = `<label>Code from your app <input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="\\s*[0-9]{3}\\s*[0-9]{3}\\s*" title="6 numbers" maxlength="12" required></label>`;

const showCodes = (codes: string[]) => popup(box => {
  box.innerHTML = `<form method="dialog"><h2>Backup Codes</h2><p>Save these. Each one works once.</p>
    <ul class="backup-codes">${codes.map(c => `<li>${esc(c)}</li>`).join("")}</ul>
    <button type="button" class="btn btn-second"><span>Copy</span></button><button class="btn btn-main" value="yes"><span>Done</span></button></form>`;
  box.querySelector<HTMLElement>(".btn-second")!.onclick = () => navigator.clipboard.writeText(codes.join("\n")).then(() => tell("Copied.", "good"), () => tell("Your browser didn't let us copy them."));
});

/** hasPassword is for people who only use Google or GitHub, who don't have one to type */
export function twoStep(on: boolean, name: string, hasPassword: () => boolean) {
  const row = $("two-step"), show = () => {
    row.querySelector("p").textContent = on ? "On" : "Off";
    row.querySelector(".setting-do").replaceChildren(...on ? [button("New Backup Codes", "btn-second", newCodes), button("Turn Off", "btn-second", turnOff)] : [button("Turn On", "btn-second", turnOn)]);
  };

  /** Asks for their password if they have one, then does it */
  const locked = async (title: string, word: string, kind: string, path: string) => {
    let said: any;
    const yes = await ask(`<h2>${title}</h2>${hasPassword() ? `<label>Password <input name="password" type="password" autocomplete="current-password" required></label>` : ""}${buttons(word, kind)}`, { save: async get => {
      const { data, error, code } = await api("/auth/two-factor/" + path, hasPassword() ? { password: get("password") } : {});
      if (error) return codeError(error, code);
      said = data;
    } });
    return yes && said;
  };

  const turnOn = async () => {
    const made = await locked("Turn On Two-Step Sign-In", "Next", "btn-main", "enable");
    if (!made) return;
    const key = new URL(made.totpURI).searchParams.get("secret")!;
    const yes = await ask(`<h2>Scan This with an Authenticator App</h2>${qrSvg(`otpauth://totp/${name}?secret=${key}&issuer=RunThisThing`)}
      <p class="quiet">Or type in this key: <span class="two-step-key">${key.match(/.{1,4}/g)!.join(" ")}</span></p>${codeBox}${buttons("Turn On")}`, { save: async get => {
      const { error, code } = await api("/auth/two-factor/verify-totp", { code: get("code").replace(/\s/g, "") });
      if (error) return codeError(error, code);
    } });
    if (!yes) return;
    on = true;
    show();
    await showCodes(made.backupCodes);
  };
  const newCodes = async () => {
    const made = await locked("Make new backup codes? The old ones stop working.", "Make New Codes", "btn-main", "generate-backup-codes");
    if (made) await showCodes(made.backupCodes);
  };
  const turnOff = async () => {
    if (!await locked("Turn off two-step sign-in?", "Turn Off", "btn-danger", "disable")) return;
    on = false;
    show();
  };
  row.append(make("div", "setting-top"));
  row.firstElementChild.innerHTML = `<div><h3>Two-Step Sign-In</h3><p class="quiet"></p></div><div class="setting-do"></div>`;
  show();
}

/** On pages only moderators or devs get, before it's on */
export const needsTwoStep = () => {
  const main = document.querySelector("main")!, box = make("div", "none");
  box.append(make("p", "", "Turn on two-step sign-in to use this page."), Object.assign(make("a", "btn btn-main"), { href: "/settings#two-step", innerHTML: "<span>Turn It On</span>" }));
  main.replaceChildren(box);
};
