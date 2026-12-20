// Forking, renaming, deleting and suggesting changes
import { indents, readSettings, type Settings } from "../../programSettings.ts";
import { api } from "../account/account.ts";
import { ask, buttons, sure } from "./parts.ts";

/** problem says what's wrong with a name, if anything */
export async function askName(label: string, start = "", problem?: (name: string) => string | undefined) {
  const box = await ask(`<label class="ask-name"><span></span> <input name="name" required maxlength="100" pattern=".*\\S.*" title="Type a name" autocomplete="off"></label>${buttons("Save", "btn-main")}`, box => {
    const input = box.querySelector("input")!;
    box.querySelector("label span")!.textContent = label;
    input.value = start;
    if (problem) {
      input.setSelectionRange(0, start.lastIndexOf(".") > 0 ? start.lastIndexOf(".") : start.length);
      input.oninput = () => input.setCustomValidity(problem(input.value.trim()) ?? "");
    }
    // Enter would press Cancel, since it's first
    input.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); box.querySelector<HTMLElement>("[value=yes]")!.click(); } };
  });
  return box?.querySelector("input")!.value.trim();
}

/** base is the files you changed, if you changed any before forking */
export const fork = (id: string, changes: { files?: object; base?: object; thumb?: string } = {}) => api(`/programs/${id}/fork`, changes);

/** note is what you said last time, if you already sent one and it's still open */
export async function suggest(id: string, name: string, note: string | null) {
  const box = await ask(`<label class="ask-name"><span></span> <textarea name="note" rows="4" required maxlength="500" placeholder="What did you change?"></textarea></label>${buttons(note ? "Send again" : "Send", "btn-main")}`, box => {
    box.querySelector("label span")!.textContent = note ? `Send your newest changes to ${name}` : `Suggest your changes to ${name}`;
    box.querySelector("textarea")!.value = note ?? "";
  });
  return box && api(`/programs/${id}/suggest`, { note: box.querySelector("textarea")!.value });
}

export async function rename(id: string, name: string) {
  const to = await askName("Rename your program", name);
  return to && to !== name ? { ...await api("/programs/" + id, { name: to }, "PATCH"), name: to } : undefined;
}

export async function askSettings(id: string, now: Settings) {
  const check = (name: keyof Settings, text: string) => `<label><input type="checkbox" name="${name}" ${now[name] ? "checked" : ""}> ${text}</label>`;
  const box = await ask(`<fieldset><legend>Code</legend>
      <label>Indent <select name="indent">${[...indents].map(([value, text]) => `<option value="${value}" ${value === now.indent ? "selected" : ""}>${text}</option>`).join("")}</select></label>
      ${check("wrap", "Wrap long lines")}${check("brackets", "Close brackets and quotes")}${check("hints", "Suggest code while typing")}
    </fieldset>
    <fieldset><legend>Program</legend>${check("rerun", "Restart after edits")}${check("console", "Open the console on Run")}</fieldset>
    ${buttons("Save", "btn-main")}`, box => {
    box.ariaLabel = "Program settings";
    // Enter would press Cancel, since it's first
    box.onkeydown = e => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) { e.preventDefault(); box.querySelector<HTMLElement>("[value=yes]")!.click(); } };
  });
  if (!box) return;
  const got = new FormData(box.querySelector("form")!);
  const settings = Object.fromEntries(Object.keys(now).map(key => [key, key === "indent" ? got.get(key) : got.has(key)]));
  return api(`/programs/${id}/settings`, readSettings(settings), "PUT");
}

export const remove = async (id: string, name: string) =>
  await sure(`Delete ${name}? You can't undo this.`, "Delete") && api("/programs/" + id, undefined, "DELETE");
