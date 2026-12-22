// Changes people sent from their forks
import { api } from "../account/account.ts";
import { ago } from "../ago.ts";
import { handle, link, make } from "./parts.ts";
import { tell } from "../tell.ts";

export type Links = { suggestion: (n: number) => string; person: (name: string) => string; program: (id: string) => string; done: () => void };

export const state = (s: { closed: number | null; accepted: number }) => s.accepted ? "Accepted" : s.closed ? "Closed" : "Open";

export async function listSuggestions(box: HTMLElement, id: string, to: Links) {
  const { data, error } = await api(`/programs/${id}/suggestions`);
  if (error) return void tell(error);
  if (!data.length) return box.replaceChildren(make("p", "none", "No suggestions yet."));
  const list = make("ul", "person-list");
  for (const s of data) {
    const row = make("li"), words = make("div"), by = make("p", "quiet", s.byNick || s.by);
    by.append(...handle(s.by, s.byNick), `, ${ago(new Date(s.closed ?? s.updated))}`);
    words.append(link(s.note, to.suggestion(s.id)), by);
    row.append(words, make("span", s.closed ? "quiet" : "", state(s)));
    list.append(row);
  }
  box.replaceChildren(list);
}
