// Color presets, in Settings. Your account has them, and this browser keeps a copy so pages don't flash
import { call } from "./account/account.ts";
import { $, esc, icon } from "./page.ts";
import { most } from "../colors.ts";
import { cardDots, cardMenu } from "./cards.ts";
import type { Item } from "./menu.ts";
import { ask, buttons, sure } from "./popup.ts";
import { tell } from "./tell.ts";
import { onLeave } from "./visit.ts";

declare const setTheme: () => void; // from theme.js

const parts = { main: "Main", second: "Secondary", accent: "Accent", bg: "Background", card: "Cards" };
const modes = { light: "Light", dark: "Dark" };
type Mode = keyof typeof modes;
type Colors = Record<keyof typeof parts, string>;
type Preset = { id: string; name: string } & Record<Mode, Colors>;

/** The first one is what ui.css already has */
export const defaults: Preset[] = [{
  id: "classic", name: "Classic",
  light: { main: "#0b7a3e", second: "#f2c14e", accent: "#0b7a3e", bg: "#ffffff", card: "#ebebeb" },
  dark: { main: "#0b7a3e", second: "#f2c14e", accent: "#4cc985", bg: "#1c1c1c", card: "#2e2e2e" },
}, {
  id: "sunset", name: "Sunset",
  light: { main: "#b3400e", second: "#c2407a", accent: "#b3400e", bg: "#fffaf3", card: "#f8e8d6" },
  dark: { main: "#ffa057", second: "#ff8fb3", accent: "#ffa057", bg: "#1a1930", card: "#2a2849" },
}];

/** If white is easier to read on it than black */
export const isDark = (color: string) => {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return .2126 * r + .7152 * g + .0722 * b < .179;
};
// color-scheme goes by the background, so words and code can always be read
const css = (c: Colors) => `color-scheme: ${isDark(c.bg) ? "dark" : "light"}; --main: ${c.main}; --main-text: ${isDark(c.main) ? "#fff" : "#000"}; --second: ${c.second}; --second-text: ${isDark(c.second) ? "#fff" : "#000"}; --select: ${c.accent}; --bg: ${c.bg}; --card: ${c.card}`;
const half = (c: Colors) => `<span class="preset-half" style="${css(c)}"><svg viewBox="12 6 183 183"><use href="/logo.svg#logo"/></svg><i></i></span>`;
const eachMode = (to: (mode: Mode) => string) => (Object.keys(modes) as Mode[]).map(to).join("");

let mine: Preset[] = [], on = "", redraw: (() => void) | undefined, saving = Promise.resolve();
const all = () => [...defaults, ...mine], find = (id: string) => all().find(p => p.id === id), picked = () => find(on) ?? defaults[0]!;

/** Presets from before Secondary use their accent for it */
const read = (saved: string) => {
  const { mine, on } = JSON.parse(saved) as { mine: Preset[]; on: string }, full = (c: Colors) => ({ ...c, second: c.second ?? c.accent });
  return { mine: mine.map(p => ({ ...p, light: full(p.light), dark: full(p.dark) })), on };
};

/** Uses what your account has. It's empty if you never changed any, or you're signed out */
export function take(saved: string) {
  ({ mine, on } = saved ? read(saved) : { mine: [], on: "" });
  if (saved) localStorage.setItem("presets", saved);
  else localStorage.removeItem("presets");
  const p = picked();
  if (p === defaults[0]) localStorage.removeItem("colors");
  else localStorage.setItem("colors", JSON.stringify({ light: css(p.light), dark: css(p.dark) }));
  localStorage.removeItem("presets unsaved");
  setTheme();
  redraw?.();
}

/** Tells your account, one at a time so an older one can't land last. If you close the page first, the next one sends it */
const save = () => {
  localStorage.setItem("presets unsaved", "yes");
  saving = saving.then(async () => {
    const colors = localStorage.getItem("presets"), { error } = await call("/me/colors", { colors }, "PUT");
    if (!error && colors === localStorage.getItem("presets")) localStorage.removeItem("presets unsaved");
    if ($("presets")) tell(error);
  });
};

/** When your account and this browser don't match */
export const follow = (saved: string, signedIn: boolean) => signedIn && localStorage.getItem("presets unsaved") ? save() : take(saved);

export function showPresets(box: HTMLElement) {
  try { ({ mine, on } = read(localStorage.getItem("presets")!)); } catch { mine = []; on = ""; }

  const draw = redraw = () => box.innerHTML = all().map(p => `<article class="card preset">
    <span class="card-thumb preset-look" aria-hidden="true">${eachMode(mode => half(p[mode]))}</span>
    <div class="card-info"><button class="card-name" value="${p.id}" aria-pressed="${p === picked()}" title="${esc(p.name)}">${esc(p.name)}</button></div>
    ${options(p).length ? cardDots(p.id, p.name, `--on: ${isDark(p.dark.bg) ? "#fff" : "#000"}`) : ""}
  </article>`).join("") + `<button class="card preset-add" aria-label="Add Preset" title="Add Preset"${all().length < most ? "" : " hidden"}>${icon("plus")}</button>`;

  /** Saves, then goes back to that preset, since drawing them again loses your place */
  const keep = (id = on) => {
    take(JSON.stringify({ on: picked().id, mine }));
    save();
    box.querySelector<HTMLElement>(`.card-name[value="${id}"]`)?.focus();
  };

  const nameBox = (name: string) => `<label>Name <input name="name" maxlength="30" pattern=".*\\S.*" title="A name" autocomplete="off" value="${esc(name)}" required></label>`;
  const nameIn = (done: HTMLElement) => done.querySelector<HTMLInputElement>("[name=name]")!.value.trim();

  /** Edits one, or makes a new one that starts out like the one you're using */
  const edit = async (old?: Preset) => {
    const from = old ?? picked();
    const readForm = (form: HTMLElement, mode: Mode) => Object.fromEntries(Object.keys(parts).map(part => [part, form.querySelector<HTMLInputElement>(`[name=${mode}-${part}]`)!.value])) as Colors;
    const done = await ask(`<h2>${old ? "Edit Preset" : "New Preset"}</h2>${nameBox(old?.name ?? "")}
      <div class="preset-sides">${eachMode(mode => `<fieldset><legend>${modes[mode]}</legend>${half(from[mode])}
        ${Object.entries(parts).map(([part, word]) => `<label>${word} <input type="color" name="${mode}-${part}" value="${from[mode][part as keyof Colors]}"></label>`).join("")}</fieldset>`)}</div>${buttons("Save")}`, { wide: true, fill: form => {
      form.oninput = () => form.querySelectorAll<HTMLElement>(".preset-half").forEach((side, i) => side.style.cssText = css(readForm(form, i ? "dark" : "light")));
    } });
    if (!done) return;
    const now = { id: old?.id ?? crypto.randomUUID(), name: nameIn(done), light: readForm(done, "light"), dark: readForm(done, "dark") };
    if (old) mine = mine.map(p => p.id === old.id ? now : p);
    else { mine.push(now); on = now.id; }
    keep(now.id);
  };

  const options = (p: Preset) => {
    const list: Item[] = [];
    const own = mine.includes(p);
    if (own) list.push(["Rename", async () => {
      const done = await ask(nameBox(p.name) + buttons("Rename"));
      if (done) { mine = mine.map(m => m.id === p.id ? { ...m, name: nameIn(done) } : m); keep(p.id); }
    }], ["Edit", () => edit(p)]);
    if (all().length < most) list.push(["Duplicate", () => {
      const copy = { ...p, id: crypto.randomUUID(), name: p.name.slice(0, 25) + " copy" };
      mine.push(copy);
      keep(copy.id);
    }]);
    if (own) list.push(["Delete", async () => {
      if (!await sure(`Delete ${p.name}?`, "Delete")) return;
      mine = mine.filter(m => m.id !== p.id);
      keep(picked().id);
    }]);
    return list;
  };

  box.onclick = e => {
    if (cardMenu(e, id => options(find(id)!))) return;
    const b = (e.target as Element).closest("button");
    if (!b) return;
    if (b.classList.contains("preset-add")) return void edit();
    on = b.value;
    keep();
  };
  draw();
  onLeave(() => redraw = undefined);
}
