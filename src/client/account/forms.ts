// Signing up, signing in, and getting back in when you forget your password
import { oldEnough } from "../../age.ts";
import { terms } from "../../terms.ts";
import { api, call } from "./account.ts";
import { botCheck } from "./bots.ts";
import { take } from "../presets.ts";
import { goTo, onSend, send as sendIt, type Get } from "../send.ts";
import { tell } from "../tell.ts";
import { codeBox, codeError } from "../two-step.ts";

const field = (label: string, input: string) => `<label>${label} <input ${input} required></label>`;
const email = field("Email", 'name="email" type="email" autocomplete="email"');
const newPassword = field("Password (at least 8 characters)", 'name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128"');
const months = Array.from({ length: 12 }, (_, i) => new Date(2000, i).toLocaleString("en", { month: "long" }));

const notSure = "We couldn't check if you're a bot. Try again.";

export const wayNames: Record<string, string> = { google: "Google", github: "GitHub" };
// their own logos, the way they ask for them to be shown
const logos: Record<string, string> = {
  google: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`,
  github: `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>`,
};
/** Google and GitHub, the ones that are set up */
export const ways = () => call("/sign-ups").then(r => (r.data.ways ?? []) as string[]);
/** For what bots go after */
const checked = async (path: string, body: object, pass: string) => {
  const { error, code } = await api(path, body, "POST", { "x-captcha-response": pass });
  return { error: ["VERIFICATION_FAILED", "MISSING_RESPONSE"].includes(code) ? notSure : error, code };
};
const saveInvite = (code: string) => { document.cookie = `invite=${code}; path=/; max-age=${code ? 3600 : 0}; samesite=lax`; };

type Step = { title: string; inside: string; bots?: boolean; button?: string; links?: [string, () => void][]; send?: (get: Get, pass: string) => Promise<string | void> | string | void };

export function openAccount(box: HTMLElement, { here, done }: { here: string; done: string }) {
  let born = "", check: ReturnType<typeof botCheck> | undefined;
  const turnedOn = ways();

  const show = ({ title, inside, bots, button, links = [], send }: Step) => {
    check?.stop();
    tell("");
    box.innerHTML = `<form class="account"><h1 tabindex="-1">${title}</h1>${inside}${bots ? `<div class="account-bots"></div>` : ""}
      ${button ? `<button class="btn btn-main can-load"><span>${button}</span></button>` : ""}
      ${links.map(([words]) => `<button type="button" class="link">${words}</button>`).join("")}</form>`;
    const spot = box.querySelector<HTMLElement>(".account-ways");
    if (spot) void turnedOn.then(on => {
      spot.hidden = !on.length;
      spot.insertAdjacentHTML("afterbegin", on.map(w => `<button type="button" class="btn btn-second can-load" value="${w}"><span>${logos[w]}Continue with ${wayNames[w]}</span></button>`).join(""));
      for (const b of spot.querySelectorAll("button")) b.onclick = () => void sendIt(b, () => useWay(b.value));
    });
    const mine = check = bots ? botCheck(box.querySelector<HTMLElement>(".account-bots")!) : undefined;
    const form = box.querySelector("form")!;
    box.querySelectorAll<HTMLElement>(".link").forEach((b, i) => b.onclick = links[i]![1]);
    onSend(form, async get => {
      const pass = await mine?.pass();
      if (check !== mine) return; // went to another step while it was checking
      const error = (pass === "" ? notSure : await send?.(get, pass ?? "")) || "";
      if (error && pass) mine?.again();
      return { error };
    });
    (form.querySelector<HTMLElement>("input, select") ?? box.querySelector("h1"))!.focus();
  };

  // off to Google or GitHub, and back here after
  const useWay = async (way: string) => {
    const agree = box.querySelector<HTMLInputElement>("[name=terms]"), up = !!agree;
    if (agree && !agree.reportValidity()) return;
    const again = here + location.search;
    const { data, error } = await api("/auth/sign-in/social", { provider: way, callbackURL: again, newUserCallbackURL: again, errorCallbackURL: here, disableRedirect: true, ...up && { requestSignUp: true, born, terms } });
    return data.url ? goTo(data.url) : { error };
  };
  const orWays = `<div class="account-ways" hidden><p class="account-or">or</p></div>`;

  const signUp = async () => /(^|; )invite=./.test(document.cookie) || (await api("/sign-ups")).data.open !== false ? askAge() : show({
    title: "Sign-Ups Aren't Open Right Now",
    inside: field("Invite Code", 'name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="50"'),
    button: "Next",
    links: [["I Already Have an Account", signIn]],
    async send(get) {
      const { data, error } = await api("/sign-ups", { code: get("code") });
      if (error) return error;
      saveInvite(data.code);
      askAge();
    },
  });
  const badInvite = async (error: string) => {
    saveInvite("");
    await signUp();
    tell(error);
  };

  const askAge = () => document.cookie.includes("no-account=1") ? tooYoung() : show({
    title: "Sign Up",
    inside: `<p>When were you born?</p><div class="account-row">
      <label>Month <select name="month" required><option value="">Month</option>${months.map((m, i) => `<option value="${`${i + 1}`.padStart(2, "0")}">${m}</option>`).join("")}</select></label>
      ${field("Year", 'name="year" inputmode="numeric" pattern="(19|20)[0-9]{2}" maxlength="4" title="4 numbers, like 2001" autocomplete="off"')}</div>
      <p class="quiet">We don't save this.</p>`,
    button: "Next",
    links: [["I Already Have an Account", signIn]],
    send(get) {
      born = `${get("year")}-${get("month")}`;
      if (oldEnough(born)) return signUpEmail();
      document.cookie = "no-account=1; path=/; max-age=86400; samesite=lax"; // so going back and changing it doesn't work
      tooYoung();
    },
  });

  const tooYoung = () => show({
    title: "You Can't Make an Account Right Now",
    inside: "",
  });

  const signUpEmail = () => show({
    title: "Sign Up",
    inside: `<label class="account-check"><input type="checkbox" name="terms" required>
      <span>I agree to the <a href="/legal#terms" target="_blank">Terms</a> and <a href="/legal#privacy" target="_blank">Privacy Policy</a></span></label>` + orWays + email + newPassword + `<p class="quiet">New accounts can comment and post after 3 days, or once a moderator approves them.</p>`,
    bots: true,
    button: "Sign Up",
    links: [["I Already Have an Account", signIn]],
    async send(get, pass) {
      const to = get("email");
      const { error, code } = await checked("/auth/sign-up/email", { name: "", email: to, password: get("password"), born, terms, callbackURL: here }, pass);
      if (code === "closed") return badInvite(error);
      if (error) return error;
      checkEmail(to);
    },
  });

  const checkEmail = (to: string) => {
    show({
      title: "Check Your Email",
      inside: `<p>We sent a link to <b></b>.</p>`,
      button: "Send It Again",
      links: [["Use a Different Email", signUp]],
      async send() {
        const { error } = await api("/auth/send-verification-email", { email: to, callbackURL: here });
        if (error) return error;
        tell("Sent!", "good");
      },
    });
    box.querySelector("b")!.textContent = to;
  };

  const signIn = (): void => show({
    title: "Sign In",
    inside: orWays + email + field("Password", 'name="password" type="password" autocomplete="current-password"'),
    button: "Sign In",
    links: [["I Forgot My Password", forgot], ["Make an Account", signUp]],
    async send(get) {
      const { data, error, code } = await api("/auth/sign-in/email", { email: get("email"), password: get("password"), callbackURL: here });
      if (code === "EMAIL_NOT_VERIFIED") return checkEmail(get("email"));
      return error || (data.twoFactorRedirect ? askCode() : next());
    },
  });

  // the password was right, or they came back from Google or GitHub, and two-step sign-in is on
  const askCode = (backup = false): void => show({
    title: "Two-Step Sign-In",
    inside: backup ? field("Backup Code", 'name="code" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="20"') : codeBox,
    button: "Sign In",
    links: [backup ? ["Use My App", () => askCode()] : ["Use a Backup Code", () => askCode(true)], ["Back to Sign In", signIn]],
    async send(get) {
      const { error, code } = await api(`/auth/two-factor/verify-${backup ? "backup-code" : "totp"}`, { code: get("code").replace(/\s/g, "") });
      if (["INVALID_TWO_FACTOR_COOKIE", "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE"].includes(code)) signIn();
      return error ? codeError(error, code) : next();
    },
  });

  const forgot = () => show({
    title: "Reset Your Password",
    inside: email,
    bots: true,
    button: "Send a Link",
    links: [["Back to Sign In", signIn]],
    async send(get, pass) {
      const { error } = await checked("/auth/request-password-reset", { email: get("email"), redirectTo: here + "/reset" }, pass);
      if (error) return error;
      show({ title: "Check Your Email", inside: "<p>If that email has an account, we sent it a link.</p>", links: [["Back to Sign In", signIn]] });
    },
  });

  const reset = (token: string) => show({
    title: "Pick a New Password",
    inside: newPassword,
    button: "Save",
    async send(get) {
      const { error } = await api("/auth/reset-password", { token, newPassword: get("password") });
      if (error) return error;
      signIn();
      tell("Saved. Sign in with your new password.", "good");
    },
  });

  const pickName = () => show({
    title: "Pick a Username",
    inside: field("Username", 'name="name" minlength="2" maxlength="30" pattern="[A-Za-z0-9][A-Za-z0-9_\\-]*[A-Za-z0-9]" title="Letters, numbers, - and _, starting and ending with a letter or number" autocomplete="off" autocapitalize="none" spellcheck="false"')
      + `<label>Nickname (optional) <input name="nick" maxlength="30" autocomplete="off"></label><p class="quiet">Don't use your real name.</p>`,
    button: "Done",
    async send(get) {
      const { error } = await api("/me", { name: get("name"), nick: get("nick") }, "PUT");
      return error || next();
    },
  });

  const oldLink = () => show({
    title: "That Link Doesn't Work Anymore",
    inside: "",
    links: [["Sign In to Get a New One", signIn], ["I Forgot My Password", forgot]],
  });

  const next = async () => {
    const { data, error } = await api("/me");
    if (error) return error;
    if (data.name) return goTo(done);
    if (data.signedIn) pickName();
    else {
      take(""); // you might have just signed out
      signIn();
    }
  };

  const query = new URLSearchParams(location.search);
  const token = query.get("token");
  if (token) history.replaceState(null, "", here + "/reset"); // it's as good as a password, so don't leave it in the address
  // what Google and GitHub sign-ins come back with when something's wrong
  const error = query.get("error") ?? "";
  if (error) history.replaceState(null, "", location.pathname);
  if (error === "signup_disabled") void signUp().then(() => tell("You don't have an account yet.", "caution"));
  else if (error === "account_not_linked") { signIn(); tell("That email already has an account. Sign in with it, then connect it in Settings.", "caution"); }
  else if (error === "unconfirmed") { signIn(); tell("Confirm your email there first.", "caution"); }
  else if (error === "closed") void badInvite("That invite code doesn't work.");
  else if (error === "many") { signIn(); tell("Too many new accounts from your internet connection. Try again tomorrow."); }
  else if (error === "blocked") { signIn(); tell("You can't make an account right now."); }
  else if (error === "access_denied") signIn();
  else if (/state|oauth|code|provider|user_info|email/.test(error)) { signIn(); tell("That didn't work. Try again."); }
  else if (query.has("error")) oldLink();
  else if (query.has("two-step")) askCode();
  else if (token) reset(token);
  else if (location.pathname.endsWith("/sign-up")) void signUp();
  else if (location.pathname.endsWith("/reset")) forgot();
  else void next();
}
