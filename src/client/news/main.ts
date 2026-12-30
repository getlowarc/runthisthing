import { api } from "../account/account.ts";
import type { Swap } from "../app.ts";
import { $, getMe } from "../page.ts";
import { profileOf, saveFollow } from "../people/bond.ts";
import { loadPosts, openNews, type Post } from "./News.tsx";
import { postTeams, site } from "./PostForm.tsx";
import { tell } from "../tell.ts";

// index.html asks for this early, but a link to a post doesn't use it. This uses it up, or News would show it later when it's old
if (/^#(post|comment)-/.test(location.hash)) void fetch("/api/posts?team=&by=&sort=").catch(() => {});

/** What people did, in the same words as invites. A fork's name already says it's one */
const activity = (a: any, i: number): Post => {
  const team = { name: a.team, url: "/team/" + encodeURIComponent(a.team) };
  const [did, where] = ({ follow: ["followed", { name: a.personNick || a.person, url: profileOf(a.person ?? "") }], team: ["joined", team], "team-program": ["added a program to", team] } as Record<string, [string, typeof team]>)[a.kind] ?? ["made"];
  return {
    id: `a${a.kind}${a.at}-${i}`, by: a.by, byNick: a.byNick, img: a.byImg, at: new Date(a.at), text: "", up: 0, down: 0, did, where,
    program: a.id ? { name: a.name, by: a.by, byNick: a.byNick, img: a.img, type: a.type, url: "/program/" + a.id } : undefined,
  };
};

export default async (swap: Swap) => {
  const [me, { posts, error }, { data: invites }, teams, { data: did }] = await Promise.all([getMe(), loadPosts(), api("/programs/invites"), postTeams(), api("/posts/activity")]);
  if (Array.isArray(did)) posts.push(...did.map(activity));
  if (Array.isArray(invites)) for (const i of invites) posts.push({
    id: "i" + i.id, by: i.by, byNick: i.byNick, img: i.byImg, at: new Date(i.created), text: "", up: 0, down: 0, did: i.owning ? "wants you to be the owner of" : "invited you to", owning: !!i.owning, program: { name: i.name, by: i.by, byNick: i.byNick, img: i.img, type: i.type, url: "/program/" + i.id },
    answer: async yes => (await (!yes && i.owning ? api(`/programs/${i.id}/owner`, undefined, "DELETE") : api(`/programs/${i.id}/${yes ? "join" : "leave"}`, {}))).error,
  });
  swap(me);
  if (error) tell(error);
  else openNews($("feed"), {
    user: me.name, nick: me.nick, img: me.img, bonds: Object.fromEntries(posts.flatMap(p => p.bond ? [[p.by, p.bond]] : [])), follow: saveFollow,
    programs: (me.programs ?? []).filter(p => !p.private).map((p: any) => ({ ...p, url: "/program/" + p.id })), start: posts, saves: true, teams: me.dev ? [...teams, site] : teams,
  });
};
