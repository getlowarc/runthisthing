// Cloudflare's bot check. Most people never see it, the box only shows up if it isn't sure about you
import { onLeave } from "../visit.ts";

// anyone can see this one, the secret half is on the server. On your own computer it's a test one that always passes
const key = () => location.hostname === "localhost" ? "1x00000000000000000000AA" : "0x4AAAAAAG5ZiKfikHPqzgnR";

let script: Promise<any> | undefined;
const load = () => script ??= new Promise((done, fail) => {
  const tag = document.createElement("script");
  tag.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  tag.onload = () => done((window as any).turnstile);
  tag.onerror = () => { script = undefined; tag.remove(); fail(); };
  document.head.append(tag);
});

/** Starts checking in box. Each pass only works once, so call again() after using it */
export function botCheck(box: HTMLElement) {
  let pass: Promise<string>, clear = () => {}, left = false;
  const again = () => {
    clear();
    box.classList.remove("is-asking");
    pass = load().then(turnstile => new Promise((done, fail) => {
      if (left) return;
      const id = turnstile.render(box, {
        sitekey: key(), action: "account", appearance: "interaction-only", size: "flexible", theme: document.documentElement.dataset.theme || "auto", retry: "never",
        callback: done, "before-interactive-callback": () => box.classList.add("is-asking"), "expired-callback": again, "error-callback": () => { fail(); return true; },
      });
      clear = () => { clear = () => {}; turnstile.remove(id); };
    }));
    pass.catch(() => {}); // pass() tries again once you press the button
  };
  const stop = () => { left = true; clear(); };
  again();
  onLeave(stop);
  return { pass: () => pass.catch(() => { again(); return pass; }).catch(() => ""), again, stop };
}
