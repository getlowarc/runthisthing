import { api } from "../account/account.ts";
import type { Swap } from "../app.ts";
import { $, getMe } from "../page.ts";
import { saveFollow } from "../people/bond.ts";
import { loadPosts, openNews } from "./News.tsx";

export default async (swap: Swap) => {
  const [me, { posts, error }, { data: invites }, { data: teams }] = await Promise.all([getMe(), loadPosts(), api("/programs/invites"), api("/teams")]);
  if (Array.isArray(invites)) for (const i of invites) posts.push({
    id: "i" + i.id, by: i.by, byNick: i.byNick, at: new Date(i.created), text: "", up: 0, down: 0, did: i.owning ? "wants you to be the owner of" : "invited you to", owning: !!i.owning, toYou: true, program: { name: i.name, by: i.by, byNick: i.byNick, img: i.img, type: i.type, url: "/program/" + i.id },
    answer: async yes => (await (!yes && i.owning ? api(`/programs/${i.id}/owner`, undefined, "DELETE") : api(`/programs/${i.id}/${yes ? "join" : "leave"}`, {}))).error,
  });
  swap(me);
  if (error) $("feed").textContent = error;
  else openNews($("feed"), {
    user: me.name, nick: me.nick, img: me.img, bonds: Object.fromEntries(posts.flatMap(p => p.bond ? [[p.by, p.bond]] : [])), follow: saveFollow,
    programs: (me.programs ?? []).map((p: any) => ({ ...p, url: "/program/" + p.id })), start: posts, saves: true,
    teams: (teams.teams ?? []).filter((t: any) => t.role !== "member").map((t: any) => t.name),
  });
};
