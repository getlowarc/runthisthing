import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { $, getMe, leave } from "./page.ts";
import { profileOf } from "./people/bond.ts";

export default async (swap: Swap) => {
  // from the emails about changing your username or email
  const query = new URLSearchParams(location.search), token = query.get("username"), oldLink = query.has("error");
  let problem = "";
  if (token || oldLink) history.replaceState(null, "", location.pathname); // it's as good as a password, so don't leave it in the address
  if (token) {
    const { data, error } = await api("/username/confirm", { token });
    if (!error) await leave(profileOf(data.name));
    problem = error;
  }

  const [me, { data: session }] = await Promise.all([getMe(), api("/auth/get-session")]);
  if (!session?.user) await leave(token || oldLink ? "/account?error" : "/account?next=/settings");
  swap(me.name ? me : { ...me, name: session.user.email, programs: [] });
  $("now").textContent = session.user.email;
  $("username").hidden = $("profile-group").hidden = !me.name;
  $("username-now").textContent = "@" + me.name;
  $("username").querySelector("[role=alert]").textContent = problem;
  if (oldLink) $("email").querySelector("[role=alert]").textContent = "That link doesn't work anymore.";

  const theme = document.documentElement.dataset, choices = [...$("theme").children] as HTMLButtonElement[];
  const showTheme = () => choices.forEach(b => { b.ariaPressed = String(b.value === (theme.theme ?? "")); b.classList.toggle("is-selected", b.ariaPressed === "true"); });
  showTheme();
  for (const b of choices) b.onclick = () => {
    theme.theme = b.value;
    if (b.value) localStorage.setItem("theme", b.value);
    else localStorage.removeItem("theme");
    showTheme();
  };

  // each form shows its own error, or done words where the button was
  type Get = (key: string) => string;
  const form = (id: string, send: (get: Get) => Promise<{ error?: string; done?: string } | undefined>) => $(id).onsubmit = async (e: SubmitEvent) => {
    e.preventDefault();
    const b = $(id).querySelector(".can-load"), said = $(id).querySelector("[role=alert]");
    if (b.classList.contains("is-loading")) return;
    said.textContent = "";
    b.classList.add("is-loading");
    const get = new FormData($(id));
    let { error, done } = await send(key => String(get.get(key) ?? "")) ?? {};
    if (error === "Invalid password") error = "That password isn't right.";
    b.classList.remove("is-loading");
    said.textContent = error ?? "";
    if (done) { said.textContent = done; $(id).reset(); }
  };

  // Change opens a setting's form, Cancel folds it back up and forgets what you typed
  const fold = (row: HTMLFormElement, open: boolean) => {
    const opener = row.querySelector<HTMLElement>(".setting-open"), box = row.querySelector<HTMLElement>(".setting-fold");
    if (!opener || !box) return;
    box.hidden = !open;
    opener.hidden = open;
    if (open) box.querySelector<HTMLElement>("input:not(:disabled), textarea:not(:disabled)")?.focus();
    else { row.reset(); row.querySelector("[role=alert]")!.textContent = ""; opener.focus(); }
  };
  for (const row of document.querySelectorAll<HTMLFormElement>("form.setting")) {
    row.querySelector<HTMLElement>(".setting-open")?.addEventListener("click", () => fold(row, true));
    row.querySelector<HTMLElement>(".setting-cancel")?.addEventListener("click", () => fold(row, false));
    if (row.querySelector("[role=alert]")!.textContent) fold(row, true); // a bad link from an email
  }

  form("username", async get => {
    const { error } = await api("/username", { name: get("name") });
    return error ? { error } : { done: `Check ${session.user.email} to okay it.` };
  });
  // one at a time, so the boxes turn into a Cancel button while you wait
  const showRequest = async () => {
    const { data } = await api("/usernames/mine"), asked = !!data.name, box = $("request");
    box.hidden = !me.name;
    for (const label of box.querySelectorAll("label")) { label.hidden = asked; label.lastElementChild.disabled = asked; }
    $("request-now").hidden = !asked;
    $("request-now").textContent = !asked ? "" : `@${data.name} · ` + (data.ready ? `Yours after ${new Date(data.ready).toLocaleDateString(undefined, { dateStyle: "long" })} unless they come back` : "Waiting for moderators");
    box.querySelector(".can-load span").textContent = asked ? "Cancel request" : "Request";
    box.dataset.asked = asked ? "yes" : "";
    // while you wait, the row just says what you asked for, with a way to cancel it
    box.querySelector(".setting-fold").hidden = !asked;
    box.querySelector(".setting-open").hidden = asked;
    box.querySelector(".setting-cancel").hidden = asked;
  };
  void showRequest();
  form("request", async get => {
    const { error } = $("request").dataset.asked ? await api("/usernames/mine", undefined, "DELETE") : await api("/usernames", { name: get("name"), why: get("why") });
    if (error) return { error };
    $("request").reset();
    await showRequest();
  });
  form("email", async get => {
    const { error } = await api("/auth/change-email", { newEmail: get("email"), callbackURL: location.pathname });
    return error ? { error } : { done: `Check ${session.user.email} to okay it.` };
  });
  form("password", async get => {
    const { error } = await api("/auth/change-password", { currentPassword: get("now"), newPassword: get("new"), revokeOtherSessions: true });
    return error ? { error } : { done: "Changed." };
  });
  form("others", async () => {
    const { error } = await api("/auth/revoke-other-sessions", {});
    return error ? { error } : { done: "Done." };
  });
  form("delete", async get => {
    $("sure").returnValue = "";
    $("sure").showModal();
    if (!await new Promise<boolean>(done => $("sure").onclose = () => done($("sure").returnValue === "yes"))) return;
    const { error } = await api("/auth/delete-user", { password: get("password"), callbackURL: "/" });
    if (error) return { error };
    location.href = "/account";
  });
  document.querySelector("main")!.inert = false; // sending a form before this would put your password in the address
};
