// Someone's profile, at /profile/username. Without a name it's yours
import { api } from "../account/account.ts";
import { $, leave, show } from "../page.ts";
import { profileOf, saveBlock, saveFollow, saveReport } from "./bond.ts";
import { openProfile } from "./Profile.tsx";

const { data: me } = await api("/me");
const name = location.pathname.split("/")[2] || (me.name && encodeURIComponent(me.name)); // already encoded
if (!name) await leave("/account");
show(me);

const { data, error } = await api("/people/" + name);
if (error) $("profile").textContent = error;
else {
  history.replaceState(null, "", profileOf(data.who.name) + location.hash);
  document.title = (data.who.nick || data.who.name) + " - RunThisThing";
  openProfile($("profile"), {
    user: me.name,
    who: { ...data.who, joined: new Date(data.who.joined) },
    programs: data.programs.map((p: any) => ({ ...p, url: "/program?" + p.id, at: new Date(p.updated) })),
    people: data.people, lists: data.lists, bonds: data.bonds, follow: saveFollow, blocked: data.blocked, block: on => saveBlock(data.who.name, on),
    reported: data.reported, report: (reason, details) => saveReport(data.who.name, reason, details),
    save: async ({ nick, bio, img = "", banner = "" }) => {
      const programOf = (url: string) => url.split("/")[3] ?? "";
      const { error } = await api("/me", { nick, bio, picture: programOf(img), banner: programOf(banner) }, "PUT");
      if (!error) show((await api("/me")).data);
      return error;
    },
  });
}
