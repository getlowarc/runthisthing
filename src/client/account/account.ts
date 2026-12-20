// Signing up, signing in, and getting back in when you forget your password
import { oldEnough } from "../../age.ts";
import { terms } from "../../terms.ts";
import { change, here as forThisPage } from "../visit.ts";
import { botCheck } from "./bots.ts";

/** Finishes even if you go to another page first */
export async function call(path: string, body?: object, method = body ? "POST" : "GET", headers = {}) {
  if (method !== "GET") change();
  try {
    const res = await fetch("/api" + path, { method, body: body && JSON.stringify(body), headers: body && { "Content-Type": "application/json", ...headers } });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return { data, code: "", error: "" };
    const error = res.status === 429 && !data.error ? "Too many tries. Wait a minute, then try again." : data.error ?? data.message ?? "Something broke on our end. Try again.";
    return { data, code: data.code as string, error: error as string };
  } catch {
    return { data: {} as any, code: "", error: "Can't reach the site. Check your internet." };
  } finally {
    if (method !== "GET") change();
  }
}
export const api = (...about: Parameters<typeof call>) => forThisPage(call(...about));

const field = (label: string, input: string) => `<label>${label} <input ${input} required></label>`;
const email = field("Email", 'name="email" type="email" autocomplete="email"');
const newPassword = field("Password (at least 8 characters)", 'name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128"');
const months = Array.from({ length: 12 }, (_, i) => new Date(2000, i).toLocaleString("en", { month: "long" }));

const notSure = "We couldn't check if you're a bot. Try again.";
/** For what bots go after */
const checked = async (path: string, body: object, pass: string) => {
  const { error, code } = await api(path, body, "POST", { "x-captcha-response": pass });
  return ["VERIFICATION_FAILED", "MISSING_RESPONSE"].includes(code) ? notSure : error;
};

type Step = { title: string; inside: string; bots?: boolean; button?: string; links?: [string, () => void][]; send?: (get: (key: string) => string, pass: string) => Promise<string | void> | string | void };

export function openAccount(box: HTMLElement, { here, done }: { here: string; done: string }) {
  let born = "", check: ReturnType<typeof botCheck> | undefined;

  const show = ({ title, inside, bots, button, links = [], send }: Step) => {
    check?.stop();
    box.innerHTML = `<form class="account"><h1 tabindex="-1">${title}</h1>${inside}${bots ? `<div class="account-bots"></div>` : ""}<p class="account-error" role="alert"></p>
      ${button ? `<button class="btn btn-main can-load"><span>${button}</span></button>` : ""}
      ${links.map(([words]) => `<button type="button" class="link">${words}</button>`).join("")}</form>`;
    const mine = check = bots ? botCheck(box.querySelector<HTMLElement>(".account-bots")!) : undefined;
    const form = box.querySelector("form")!, error = box.querySelector(".account-error")!, main = box.querySelector<HTMLButtonElement>(".btn-main");
    box.querySelectorAll<HTMLElement>(".link").forEach((b, i) => b.onclick = links[i]![1]);
    form.onsubmit = async e => {
      e.preventDefault();
      if (!main || main.classList.contains("is-loading")) return;
      error.textContent = "";
      main.classList.add("is-loading");
      const data = new FormData(form);
      const pass = await mine?.pass();
      if (check !== mine) return; // went to another step while it was checking
      const problem = pass === "" ? notSure : await send?.(key => String(data.get(key) ?? ""), pass ?? "");
      if (problem && pass) mine?.again();
      main.classList.remove("is-loading");
      if (problem) error.textContent = problem;
    };
    (form.querySelector<HTMLElement>("input, select") ?? box.querySelector("h1"))!.focus();
  };

  const signUp = async () => (await api("/sign-ups")).data.open === false ? show({
    title: "Sign-ups aren't open yet",
    inside: "",
    links: [["I was invited", askAge], ["I already have an account", signIn]],
  }) : askAge();

  const askAge = () => document.cookie.includes("no-account=1") ? tooYoung() : show({
    title: "Sign up",
    inside: `<p>When were you born?</p><div class="account-row">
      <label>Month <select name="month" required><option value="">Month</option>${months.map((m, i) => `<option value="${`${i + 1}`.padStart(2, "0")}">${m}</option>`).join("")}</select></label>
      ${field("Year", 'name="year" inputmode="numeric" pattern="(19|20)[0-9]{2}" maxlength="4" title="4 numbers, like 2001" autocomplete="off"')}</div>
      <p class="quiet">We don't save this.</p>`,
    button: "Next",
    links: [["I already have an account", signIn]],
    send(get) {
      born = `${get("year")}-${get("month")}`;
      if (oldEnough(born)) return signUpEmail();
      document.cookie = "no-account=1; path=/; max-age=86400; samesite=lax"; // so going back and changing it doesn't work
      tooYoung();
    },
  });

  const tooYoung = () => show({
    title: "You can't make an account right now",
    inside: "",
  });

  const signUpEmail = () => show({
    title: "Sign up",
    inside: email + newPassword + `<label class="account-check"><input type="checkbox" name="terms" required>
      <span>I agree to the <a href="/legal#terms" target="_blank">Terms</a> and <a href="/legal#privacy" target="_blank">Privacy Policy</a></span></label>`,
    bots: true,
    button: "Sign up",
    links: [["I already have an account", signIn]],
    async send(get, pass) {
      const to = get("email");
      const error = await checked("/auth/sign-up/email", { name: "", email: to, password: get("password"), born, terms, callbackURL: here }, pass);
      if (error) return error;
      checkEmail(to);
    },
  });

  const checkEmail = (to: string) => {
    show({
      title: "Check your email",
      inside: `<p>We sent a link to <b></b>.</p>`,
      button: "Send it again",
      links: [["Use a different email", signUp]],
      async send() {
        const { error } = await api("/auth/send-verification-email", { email: to, callbackURL: here });
        return error || "Sent!";
      },
    });
    box.querySelector("b")!.textContent = to;
  };

  const signIn = () => show({
    title: "Sign in",
    inside: email + field("Password", 'name="password" type="password" autocomplete="current-password"'),
    button: "Sign in",
    links: [["I forgot my password", forgot], ["Make an account", signUp]],
    async send(get) {
      const { error, code } = await api("/auth/sign-in/email", { email: get("email"), password: get("password"), callbackURL: here });
      if (code === "EMAIL_NOT_VERIFIED") return checkEmail(get("email"));
      return error || next();
    },
  });

  const forgot = () => show({
    title: "Reset your password",
    inside: email,
    bots: true,
    button: "Send a link",
    links: [["Back to sign in", signIn]],
    async send(get, pass) {
      const error = await checked("/auth/request-password-reset", { email: get("email"), redirectTo: here + "/reset" }, pass);
      if (error) return error;
      show({ title: "Check your email", inside: "<p>If that email has an account, we sent it a link.</p>", links: [["Back to sign in", signIn]] });
    },
  });

  const reset = (token: string) => show({
    title: "Pick a new password",
    inside: newPassword,
    button: "Save",
    async send(get) {
      const { error } = await api("/auth/reset-password", { token, newPassword: get("password") });
      if (error) return error;
      signIn();
      box.querySelector(".account-error")!.textContent = "Saved. Sign in with your new password.";
    },
  });

  const pickName = () => show({
    title: "Pick a username",
    inside: field("Username", 'name="name" minlength="2" maxlength="30" pattern="[A-Za-z0-9][A-Za-z0-9_\\-]*[A-Za-z0-9]" title="Letters, numbers, - and _, starting and ending with a letter or number" autocomplete="off" autocapitalize="none" spellcheck="false"')
      + `<label>Nickname (optional) <input name="nick" maxlength="30" autocomplete="off"></label><p class="quiet">Don't use your real name.</p>`,
    button: "Done",
    async send(get) {
      const { error } = await api("/me", { name: get("name"), nick: get("nick") }, "PUT");
      return error || next();
    },
  });

  const oldLink = () => show({
    title: "That link doesn't work anymore",
    inside: "",
    links: [["Sign in to get a new one", signIn], ["I forgot my password", forgot]],
  });

  const next = async () => {
    const { data, error } = await api("/me");
    if (error) return error;
    if (data.name) location.href = done;
    else if (data.signedIn) pickName();
    else signIn();
  };

  const query = new URLSearchParams(location.search);
  const token = query.get("token");
  if (token) history.replaceState(null, "", here + "/reset"); // it's as good as a password, so don't leave it in the address
  if (query.has("error")) oldLink();
  else if (token) reset(token);
  else if (location.pathname.endsWith("/sign-up")) void signUp();
  else if (location.pathname.endsWith("/reset")) forgot();
  else void next();
}
