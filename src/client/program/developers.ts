// Who can change the code: the list, and inviting people
import { api } from "../account/account.ts";
import { ago } from "../ago.ts";
import { findPeople } from "../people/find.ts";
import { button, handle, link, make, person, send, sure } from "./parts.ts";

type Program = { id: string; name: string; isOwner: boolean };
type Person = { name: string; nick: string; img?: string; isOwner: number; updated: number | null; offered: number };
type Links = { person: (name: string) => string; done: () => void };

export async function openDevelopers(box: HTMLElement, program: Program, me: string | undefined, to: Links) {
  const at = `/programs/${program.id}/developers`;
  const { data, error } = await api(at);
  if (error) return box.replaceChildren(make("p", "quiet", error));
  const { people, invited, invitedYou } = data as { people: Person[]; invited: { name: string; nick: string; img?: string }[]; invitedYou: boolean };
  const problem = make("p", "account-error");
  problem.role = "alert";

  const reload = () => openDevelopers(box, program, me, to);
  const remove = (word: string, name: string, question: string, then: () => void) => {
    const b = button(word, "", async () => {
      if (question && !await sure(question, word)) return;
      const done = await send(b, () => word === "Leave" ? api(`/programs/${program.id}/leave`, {}) : api(`${at}/${name}`, undefined, "DELETE"));
      if (done?.error) problem.textContent = done.error;
      else if (done) then();
    });
    b.ariaLabel = `${word} ${name}`;
    return b;
  };

  const own = (word: string, p: Person) => {
    const b = button(word, "", async () => {
      if (word === "Make owner" && !await sure(`Make ${p.nick || p.name} the owner of ${program.name}?`, word)) return;
      const done = await send(b, () => api(`/programs/${program.id}/owner`, { name: p.name }, word === "Make owner" ? "PUT" : "DELETE"));
      if (done?.error) problem.textContent = done.error;
      else if (done) reload();
    });
    b.ariaLabel = `${word} ${p.name}`;
    return b;
  };

  const list = make("ul", "people");
  const row = (name: string, nick: string, img: string | undefined, ...more: (Node | false)[]) => {
    const li = make("li"), a = Object.assign(link("", to.person(name)), { className: "btn" }), inside = make("span");
    a.title = "@" + name;
    const face = img ? Object.assign(make("img", "avatar"), { src: img, alt: "" }) : make("span", "avatar", [...nick || name][0]!.toUpperCase());
    if (!img) face.ariaHidden = "true";
    face.dataset.who = name;
    inside.append(face, make("span", "cut", nick || name), ...handle(name, nick), ...more.filter(m => m instanceof HTMLSpanElement));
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
  box.replaceChildren(top, problem, list);

  function answer() {
    const row = make("div", "invited"), words = make("p"), owner = people.find(p => p.isOwner)!, owning = people.some(p => p.name === me);
    words.append(person(owner.name, owner.nick, to.person(owner.name)), owning ? " wants you to be the owner" : " invited you");
    const choice = (word: string, kind: string, path: string, method = "POST") => {
      const b = button(word, kind, async () => {
        const done = await send(b, () => api(`/programs/${program.id}/${path}`, {}, method));
        if (done?.error) problem.textContent = done.error;
        else if (done) to.done();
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
    form.onsubmit = async e => {
      e.preventDefault();
      const done = await send(b, async () => api(at, { name: await who() }));
      if (done?.error) problem.textContent = done.error;
      else if (done) {
        await reload();
        box.querySelector("input")?.focus();
      }
    };
    form.append(input, b);
    const who = findPeople(input);
    return form;
  }
}
