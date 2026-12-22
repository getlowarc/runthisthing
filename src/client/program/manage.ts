// Forking, renaming, deleting and suggesting changes
import { indents, readSettings, type Settings } from "../../programSettings.ts";
import { api } from "../account/account.ts";
import { esc } from "../page.ts";
import { ask, buttons, sure } from "../popup.ts";
import { goTo } from "../send.ts";

/** problem says what's wrong with a name, if anything. With canHide it also asks if it's private */
export async function askName(label: string, start = "", problem?: (name: string) => string | undefined, { canHide = false, save }: { canHide?: boolean; save?: (name: string) => Promise<string | void> } = {}) {
  const box = await ask(`<label>${esc(label)} <input name="name" required maxlength="100" pattern=".*\\S.*" title="Type a name" autocomplete="off"></label>${canHide ? `<label><input type="checkbox" name="private"> Private</label>` : ""}${buttons("Save")}`, { save: save && (get => save(get("name"))), fill: box => {
    const input = box.querySelector("input")!;
    input.value = start;
    if (problem) {
      input.setSelectionRange(0, start.lastIndexOf(".") > 0 ? start.lastIndexOf(".") : start.length);
      input.oninput = () => input.setCustomValidity(problem(input.value.trim()) ?? "");
    }
  } });
  return box && { name: box.querySelector("input")!.value.trim(), private: !!box.querySelector<HTMLInputElement>("[name=private]")?.checked };
}

/** base is the files you changed, if you changed any before forking */
export const fork = (id: string, changes: { files?: object; base?: object; thumb?: string } = {}) => api(`/programs/${id}/fork`, changes);

/** note is what you said last time, if you already sent one and it's still open */
export async function suggest(id: string, name: string, note: string | null, to: (sent: { program: string; id: string }) => string) {
  await ask(`<label>${note ? "Send your newest changes to" : "Suggest your changes to"} ${esc(name)} <textarea name="note" rows="4" required maxlength="500" placeholder="What did you change?">\n${esc(note ?? "")}</textarea></label>${buttons(note ? "Send again" : "Send")}`, { save: async get => {
    const { data, error } = await api(`/programs/${id}/suggest`, { note: get("note") });
    return error || goTo(to(data));
  } });
}

export const rename = (id: string, name: string) =>
  askName("Rename your program", name, undefined, { save: async to => to === name ? "" : (await api("/programs/" + id, { name: to }, "PATCH")).error });

export async function askSettings(id: string, now: Settings) {
  const check = (name: keyof Settings, text: string) => `<label><input type="checkbox" name="${name}" ${now[name] ? "checked" : ""}> ${text}</label>`;
  let saved: Settings | undefined;
  await ask(`<h2>Program settings</h2>
    <fieldset><legend>Code</legend>
      <label>Indent <select name="indent">${[...indents].map(([value, text]) => `<option value="${value}" ${value === now.indent ? "selected" : ""}>${text}</option>`).join("")}</select></label>
      ${check("wrap", "Wrap long lines")}${check("brackets", "Close brackets and quotes")}${check("hints", "Suggest code while typing")}
    </fieldset>
    <fieldset><legend>Program</legend>${check("rerun", "Restart after edits")}${check("console", "Open the console on Run")}</fieldset>
    ${buttons("Save")}`, { save: async get => {
    const { data, error } = await api(`/programs/${id}/settings`, readSettings(Object.fromEntries(Object.keys(now).map(key => [key, key === "indent" ? get(key) : !!get(key)]))), "PUT");
    if (!error) saved = data;
    return error;
  } });
  return saved;
}

export const hide = (id: string, name: string, on: boolean) =>
  sure(on ? `Make ${name} private? It comes off your teams, and copies people already have stay.` : `Make ${name} public? Anyone can see, use and change the code.`, on ? "Make private" : "Make public", { save: async () => (await api("/programs/" + id, { private: on }, "PATCH")).error });

export const remove = (id: string, name: string) =>
  sure(`Delete ${name}? You can't undo this.`, "Delete", { save: async () => (await api("/programs/" + id, undefined, "DELETE")).error || goTo("/profile") });
