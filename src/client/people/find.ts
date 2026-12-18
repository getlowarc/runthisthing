// Finds people by nickname or username while you type, for the invite boxes
import { api } from "../account/account.ts";
import { avatar, esc, handle } from "../page.ts";

type Person = { name: string; nick: string; img?: string };

/** Gives back a function that says which username they mean. A nickname works if only one person has it */
export function findPeople(input: HTMLInputElement) {
  const box = document.createElement("div"), list = document.createElement("ul");
  box.className = "find";
  list.id = "found";
  list.role = "listbox";
  list.ariaLabel = "People";
  list.hidden = true;
  input.replaceWith(box);
  box.append(input, list);
  input.role = "combobox";
  input.ariaAutoComplete = "list";
  input.ariaExpanded = "false";
  input.setAttribute("aria-controls", "found");

  const typed = () => input.value.trim().replace(/^@/, "");
  const search = async (q: string): Promise<Person[]> => {
    const { data, error } = await api("/people?invite&q=" + encodeURIComponent(q));
    return error ? [] : data;
  };
  let people: Person[] = [], on = -1, timer: ReturnType<typeof setTimeout> | undefined;
  const mark = (n: number) => {
    on = n;
    [...list.children].forEach((li, i) => li.ariaSelected = String(i === n));
    if (n < 0) input.removeAttribute("aria-activedescendant");
    else input.setAttribute("aria-activedescendant", "found-" + n);
  };
  const show = (found: Person[]) => {
    people = found;
    list.innerHTML = found.map((p, i) => `<li role="option" id="found-${i}">${avatar(p.nick || p.name, p.img)}<span class="cut">${esc(p.nick || p.name)}</span>${handle(p.name, p.nick)}</li>`).join("");
    list.hidden = !found.length;
    input.ariaExpanded = String(!!found.length);
    mark(-1);
  };
  const close = () => { clearTimeout(timer); show([]); };
  const choose = (n: number) => { input.value = people[n]!.name; close(); };

  input.oninput = () => {
    clearTimeout(timer);
    const q = typed();
    if (!q) return show([]);
    timer = setTimeout(async () => {
      const found = await search(q);
      if (q === typed() && document.activeElement === input) show(found.slice(0, 6));
    }, 200);
  };
  input.onblur = close;
  input.onkeydown = e => {
    if (!people.length) return;
    const way = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (way) mark(on < 0 && way < 0 ? people.length - 1 : (on + way + people.length) % people.length);
    else if (e.key === "Enter" && on >= 0) choose(on);
    else if (e.key === "Escape") close();
    else return;
    e.preventDefault();
  };
  list.onmousedown = e => e.preventDefault(); // keeps you in the box
  list.onclick = e => { const li = (e.target as Element).closest("li"); if (li) choose([...list.children].indexOf(li)); };

  return async () => {
    const q = typed(), same = (s: string) => s.toLowerCase() === q.toLowerCase();
    close();
    const found = q ? await search(q) : [], nicks = found.filter(p => same(p.nick));
    return !found.some(p => same(p.name)) && nicks.length === 1 ? nicks[0]!.name : q;
  };
}
