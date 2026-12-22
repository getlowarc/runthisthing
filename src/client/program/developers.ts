// Who can change the code: the list, and inviting people
import { api } from "../account/account.ts";
import { ago } from "../ago.ts";
import { avatar } from "../page.ts";
import { findPeople } from "../people/find.ts";
import { button, handle, link, make, person } from "./parts.ts";
import { sure } from "../popup.ts";
import { onSend, send } from "../send.ts";
import { tell } from "../tell.ts";

type Program = { id: string; name: string; isOwner: boolean };
type Person = { name: string; nick: string; img?: string; isOwner: number; updated: number | null; offered: number };
type Links = { person: (name: string) => string; done: () => void };

export async function openDevelopers(box: HTMLElement, program: Program, me: string | undefined, to: Links) {
  const at = `/programs/${program.id}/developers`;
  const { data, error } = await api(at);
  if (error) return void tell(error);
  const { people, invited, invitedYou } = data as { people: Person[]; invited: { name: string; nick: string; img?: string }[]; invitedYou: boolean };

  const reload = () => openDevelopers(box, program, me, to);
  const remove = (word: string, name: string, question: string, then: () => void) => {
    const b = button(word, "", async () => {
      const call = () => word === "Leave" ? api(`/programs/${program.id}/leave`, {}) : api(`${at}/${name}`, undefined, "DELETE");
      if (await (question ? sure(question, word, { save: async () => (await call()).error }) : send(b, call))) then();
    });
    b.ariaLabel = `${word} ${name}`;
    return b;
  };

  const own = (word: string, p: Person) => {
    const b = button(word, "", async () => {
      const making = word === "Make owner", call = () => api(`/programs/${program.id}/owner`, { name: p.name }, making ? "PUT" : "DELETE");
      if (await (making ? sure(`Make ${p.nick || p.name} the owner of ${program.name}?`, word, { save: async () => (await call()).error }) : send(b, call))) reload();
    });
    b.ariaLabel = `${word} ${p.name}`;
    return b;
  };

  const list = make("ul", "people");
  const row = (name: string, nick: string, img: string | undefined, ...more: (Node | false)[]) => {
    const li = make("li"), a = Object.assign(link("", to.person(name)), { className: "btn" }), inside = make("span");
    a.title = "@" + name;
    inside.innerHTML = avatar(nick || name, img, name);
    inside.append(make("span", "cut", nick || name), ...handle(name, nick), ...more.filter(m => m instanceof HTMLSpanElement));
    a.append(inside);
    li.append(a, ...more.filter(m => m instanceof HTMLButtonElement));
    list.append(li);
  };
  for (const p of people) row(p.name, p.nick, p.img,
    !!p.isOwner && make("span", "quiet", "Owner"),
    make("span", "quiet", p.offered ? "Asked to be owner" : p.updated ? ago(new Date(p.updated)) : "No changes yet"),
    !p.isOwner && program.isOwner && own(p.offered ? "Cancel" : "Make owner", p),
    !p.isOwner && program.isOwner && remove("Remove", p.name, `Remove ${p.nick || p.name} from ${program.name}?`, reload),
    !p.isOwner && p.name === me && remove("Leave", p.name, `Leave ${program.name}?`, to.done));
  for (const { name, nick, img } of invited) row(name, nick, img, make("span", "quiet", "Invited"), remove("Cancel", name, "", reload));

  const latest = people[0], top = make("div", "developers-top"), updated = make("p");
  if (latest?.updated) updated.append(`Updated ${ago(new Date(latest.updated))} by `, person(latest.name, latest.nick, to.person(latest.name)));
  if (program.isOwner) top.append(invite());
  if (invitedYou) top.append(answer());
  top.append(updated);
  box.replaceChildren(top, list);

  function answer() {
    const row = make("div", "invited"), words = make("p"), owner = people.find(p => p.isOwner)!, owning = people.some(p => p.name === me);
    words.append(person(owner.name, owner.nick, to.person(owner.name)), owning ? " wants you to be the owner" : " invited you");
    const choice = (word: string, kind: string, path: string, method = "POST") => {
      const b = button(word, kind, async () => {
        if (await send(b, () => api(`/programs/${program.id}/${path}`, {}, method))) to.done();
      });
      return b;
    };
    const both = make("div", "program-do");
    both.append(choice(owning ? "Accept" : "Join", "btn-main", "join"), owning ? choice("Decline", "btn-second", "owner", "DELETE") : choice("Decline", "btn-second", "leave"));
    row.append(words, both);
    return row;
  }

  function invite() {
    const form = make("form", "invite") as HTMLFormElement;
    const input = Object.assign(document.createElement("input"), { name: "name", placeholder: "Username or nickname", required: true, maxLength: 31, autocomplete: "off", autocapitalize: "none", spellcheck: false });
    input.ariaLabel = "Username or nickname";
    const b = button("Invite", "btn-main", () => {});
    onSend(form, async () => api(at, { name: await who() }), async () => {
      await reload();
      box.querySelector("input")?.focus();
    });
    form.append(input, b);
    const who = findPeople(input);
    return form;
  }
}
