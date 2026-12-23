// Someone's teams as cards, on their profile and on Teams
import { useReducer, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "../account/account.ts";
import { Picks, TeamCard, type TeamInfo } from "../Card.tsx";
import { mount } from "../mount.ts";
import { tell } from "../tell.ts";

export const teamSorts = ["Recent", "Name", "Members"];

export function TeamCards({ teams, sort, mine }: { teams: TeamInfo[]; sort: string; mine?: boolean }) {
  const [, draw] = useReducer((n: number) => n + 1, 0);
  // kept on the team itself, so it's still right after you've been on another tab
  const pin = async (t: TeamInfo) => {
    const put = (on: boolean) => { t.pinned = +on; draw(); }, on = !t.pinned;
    put(on);
    if (tell((await api(`/teams/${encodeURIComponent(t.name)}/pin`, {}, on ? "PUT" : "DELETE")).error)) put(!on);
  };
  const by = { Name: (a: TeamInfo, b: TeamInfo) => a.name.localeCompare(b.name), Members: (a: TeamInfo, b: TeamInfo) => b.members - a.members }[sort] ?? ((a, b) => b.joined - a.joined);
  if (!teams.length) return <p className="none">No teams yet.</p>;
  return <div className="cards">{teams.toSorted((a, b) => +!!b.pinned - +!!a.pinned || by(a, b)).map(t => <TeamCard key={t.name} {...t} onPin={mine ? () => pin(t) : undefined} />)}</div>;
}

function YourTeams({ teams }: { teams: TeamInfo[] }) {
  const [sort, setSort] = useState(teamSorts[0]!);
  return <>
    {teams.length > 1 && createPortal(<Picks label="Sort" words={teamSorts} now={sort} onPick={setSort} />, document.getElementById("sort")!)}
    <TeamCards teams={teams} sort={sort} mine />
  </>;
}
export const openTeams = (box: HTMLElement, teams: TeamInfo[]) => mount(box, <YourTeams teams={teams} />);
