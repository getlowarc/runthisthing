// Someone's profile, at /profile/username. Without a name it's yours
import { api } from "../account/account.ts";
import type { Swap } from "../app.ts";
import { $, getMe, leave, show } from "../page.ts";
import { profileOf, saveBlock, saveFollow, saveReport, saveTeamFollow } from "./bond.ts";
import { programOf } from "../pick.ts";
import { openProfile } from "./Profile.tsx";
import { tell } from "../tell.ts";

export default async (swap: Swap) => {
  const named = location.pathname.split("/")[2]; // already encoded
  const [me, found] = await Promise.all([getMe(), named ? api("/people/" + named) : undefined]);
  if (!named && !me.name) await leave("/account");
  const { data, error } = found ?? await api("/people/" + encodeURIComponent(me.name!));
  if (error && data.team) await leave("/team/" + named);
  swap(me);
  if (error) return void tell(error);
  const address = profileOf(data.who.name);
  if (location.pathname !== address) history.replaceState(null, "", address + location.hash);
  document.title = data.who.nick ? `${data.who.nick} (@${data.who.name})` : data.who.name;
  openProfile($("profile"), {
    user: me.name, nick: me.nick, img: me.img, paid: !!me.paid, moderator: !!(me.moderator && me.twoStep),
    who: { ...data.who, joined: new Date(data.who.joined) },
    programs: data.programs.map((p: any) => ({ ...p, url: "/program/" + p.id, at: new Date(p.updated), fork: !!p.isFork, pinned: !!p.pinned })),
    teams: data.teams, followedTeams: data.followedTeams, followTeam: saveTeamFollow, people: data.people, lists: data.lists, bonds: data.bonds, follow: saveFollow, blocked: data.blocked, block: on => saveBlock(data.who.name, on),
    reported: data.reported, report: (reason, details) => saveReport(data.who.name, reason, details),
    pin: async (id, on) => (await api(`/programs/${id}/pin`, {}, on ? "PUT" : "DELETE")).error,
    save: async ({ nick, bio, effect, img, banner }) => {
      const { data: saved, error } = await api("/me", { nick, bio, effect, picture: programOf(img), banner: programOf(banner) }, "PUT");
      if (!error && banner !== data.who.banner) await import("../program/banner.ts").then(m => m.sharpen(banner ?? "", data.who.banner)).catch(() => {});
      if (!error) show(await getMe());
      return { data: saved, error };
    },
  });
};
