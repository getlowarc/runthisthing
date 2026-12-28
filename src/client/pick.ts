// A popup with a search box where you pick some of what it finds
import { api } from "./account/account.ts";
import { card, pickDot } from "./cards.ts";
import { avatar, esc, handle, icon, typeIcon } from "./page.ts";
import { ask } from "./popup.ts";
import { tell } from "./tell.ts";

/** find gives back the html for each one, by id. draw gets whether it's picked. save gives back what went wrong. With one you only pick one, and now is the one it starts on */
export const pickSome = <T>({ title, search, word, kind, none, one: single, now, find, draw, save }: {
  title: string; search: string; word: string; kind: string; none: string; one?: boolean; now?: string;
  find: (q: string) => Map<string, T> | Promise<Map<string, T>>; draw: (one: T, picked: boolean) => string; save: (ids: string[]) => Promise<string | void>;
}) => {
  const picked = new Set(now ? [now] : []);
  return ask(`<div class="pick-top"><h2>${title}</h2><button type="button" class="btn btn-icon" aria-label="Close" onclick="this.closest('dialog').close()">${icon("x")}</button></div>
    <div class="pick-bar"><div class="search">${icon("search")}<input type="search" placeholder="${search}" aria-label="${search}" autocomplete="off"></div>
      <button class="btn btn-main can-load" value="yes" ${now ? "" : "disabled"}><span>${icon(now ? "pencil" : kind === "cards" ? "plus" : "user-plus")}<span class="pick-word">${word}</span></span></button></div>
    <div class="pick-list ${kind}" role="group" aria-label="${title}"></div>`, {
    save: () => save([...picked]),
    fill: box => {
      box.classList.add("is-picks");
      const input = box.querySelector("input")!, list = box.querySelector<HTMLElement>(".pick-list")!, go = box.querySelector<HTMLButtonElement>("[value=yes]")!;
      let ids: string[] = [], timer: ReturnType<typeof setTimeout> | undefined, latest = 0;
      const show = async () => {
        const mine = ++latest, found = await find(input.value.trim().replace(/^@/, ""));
        if (mine !== latest || !box.isConnected) return;
        ids = [...found.keys()];
        list.innerHTML = [...found].map(([id, one]) => draw(one, picked.has(id))).join("") || `<p class="none">${none}</p>`;
      };
      input.oninput = () => { clearTimeout(timer); timer = setTimeout(show, 200); };
      input.onkeydown = e => { if (e.key === "Enter") e.preventDefault(); }; // you're still looking
      list.onclick = e => {
        const one = [...list.children].find(c => c.contains(e.target as Element)), id = ids[[...list.children].indexOf(one!)], b = one?.matches("button") ? one : one?.querySelector("[aria-pressed]");
        if (!id || !b) return;
        const on = !picked.has(id);
        if (single) { picked.clear(); for (const old of list.querySelectorAll("[aria-pressed=true]")) old.ariaPressed = "false"; }
        if (on) picked.add(id); else picked.delete(id);
        b.ariaPressed = String(on);
        go.disabled = !picked.size;
        go.querySelector(".pick-word")!.textContent = picked.size && !single ? `${word} ${picked.size}` : word;
        tell("");
      };
      void show();
    },
  });
};

type Program = { id?: string; name: string; img?: string; type?: string | null };
/** Picks from programs you already have a list of. save gets their ids */
export const pickPrograms = ({ programs, ...more }: { title: string; word: string; programs: Program[]; one?: boolean; now?: string; save: (ids: string[]) => Promise<string | void> }) => pickSome({
  search: "Find a program", kind: "cards", none: "No programs.", ...more,
  find: q => new Map(programs.filter(p => p.name.toLowerCase().includes(q.toLowerCase())).map(p => [p.id!, p])),
  draw: (p, picked) => card({ name: p.name, url: "", icon: typeIcon(p.type), img: p.img, picked }),
});

/** Which program a thumbnail is from */
export const programOf = (img = "") => img.split("/")[3] ?? "";
/** A picture and a banner, for a form in ask: html goes in it, and fill starts it. They come from programs' thumbnails, so nobody can upload anything */
export const pickImages = (all: Program[], now: { img?: string; banner?: string }) => {
  const programs = [...new Map(all.filter(p => p.img).map(p => [p.id, p])).values()], kinds = [["img", "Picture"], ["banner", "Banner"]] as const;
  return {
    html: !programs.length && !now.img && !now.banner ? "" : kinds.map(([name, word]) => `<div class="picked"><input type="hidden" name="${name}" value="${esc(now[name] ?? "")}"><span class="thumb"></span>
      <button type="button" class="btn btn-second" aria-haspopup="dialog"><span>Pick ${word}</span></button><button type="button" class="btn btn-second" aria-label="Remove ${word}"><span>${icon("x")}Remove</span></button></div>`).join(""),
    fill: (box: HTMLElement) => box.querySelectorAll(".picked").forEach((row, i) => {
      const input = row.querySelector("input")!, [pick, remove] = row.querySelectorAll("button"), word = kinds[i]![1];
      const show = (img: string) => {
        input.value = img;
        row.querySelector(".thumb")!.innerHTML = img ? `<img src="${esc(img)}" alt="">` : icon("photo");
        remove!.hidden = !img;
      };
      pick!.onclick = () => pickPrograms({ title: `Pick a ${word}`, word: "Pick", programs, one: true, now: programOf(input.value), save: async ([id]) => show(programs.find(p => p.id === id)?.img ?? input.value) });
      remove!.onclick = () => { show(""); pick!.focus(); };
      show(input.value);
    }),
  };
};

type Person = { name: string; nick: string; img?: string };
/** Picks people to invite. It starts with people you know, friends first, and leaves out anyone taken. save gets their usernames */
export const pickPeople = ({ me, taken, save }: { me: string; taken: Person[]; save: (names: string[]) => Promise<string | void> }) => {
  const out = new Set(taken.map(p => p.name));
  let known: Promise<Person[]> | undefined;
  const friends = async () => {
    const { data } = await api("/people/" + encodeURIComponent(me));
    const near = new Set(data?.lists.friends);
    return ((data?.people ?? []) as Person[]).sort((a, b) => +near.has(b.name) - +near.has(a.name));
  };
  return pickSome<Person>({
    title: "Invite People", search: "Username or nickname", word: "Invite", kind: "people", none: "Nobody found.", save,
    find: async q => {
      const found: Person[] = q ? (await api("/people?invite&q=" + encodeURIComponent(q))).data ?? [] : await (known ??= friends());
      return new Map(found.filter(p => !out.has(p.name)).slice(0, 30).map(p => [p.name, p]));
    },
    draw: (p, picked) => `<button type="button" class="pick-person" aria-pressed="${picked}">${pickDot}${avatar(p.nick || p.name, p.img)}<span class="cut">${esc(p.nick || p.name)}</span>${handle(p.name, p.nick)}</button>`,
  });
};
