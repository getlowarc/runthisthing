// The uptime site's form. The rest of its page works without a script
import "./ui.css";
import { onSend, send } from "./send.ts";
import { tell } from "./tell.ts";

const ask = async (what: { do: string; email?: string; id?: string }): Promise<{ error?: string }> => {
  try {
    return await (await fetch("/emails", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(what) })).json();
  } catch { return { error: "Something went wrong. Try again." }; }
};
const did = { confirm: "You're subscribed.", unsubscribe: "You're unsubscribed." };

const form = document.querySelector("form")!, stop = form.querySelector<HTMLButtonElement>("[type=button]")!;
onSend(form, get => ask({ do: "subscribe", email: get("email") }), () => tell("Check your email to confirm.", "info"));
stop.onclick = async () => {
  if (form.reportValidity() && await send(stop, () => ask({ do: "unsubscribe", email: form.email.value }))) tell(did.unsubscribe, "good");
};

// the links in emails. Opening one isn't enough on its own, since some mail apps open every link to check it
const link = new URLSearchParams(location.search);
for (const what of ["confirm", "unsubscribe"] as const) {
  const id = link.get(what);
  if (!id) continue;
  history.replaceState(null, "", "/");
  void ask({ do: what, id }).then(({ error }) => tell(error) || tell(did[what], "good"));
}
