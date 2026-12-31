// Someone's profile: who they are, their programs, posts and comments, and the people they know
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { lessonAt } from "../../address.ts";
import { colorsOf, effectIn, effects, isBeta } from "../../effects.ts";
import { urgent } from "../../reasons.ts";
import { api } from "../account/account.ts";
import { ago } from "../ago.ts";
import { Avatar, Card, compact, Nick, PersonLink, Picks, type CardInfo, type TeamInfo } from "../Card.tsx";
import { tell } from "../comments/Discussion.tsx";
import { Text } from "../comments/parts.tsx";
import { ask, askReport, buttons, sure } from "../popup.ts";
import { pickImages } from "../pick.ts";
import { lessonName } from "../courses.ts";
import { Icon } from "../editor/Icon.tsx";
import * as icons from "../icons.ts";
import { openMenu, type Item } from "../menu.ts";
import { send } from "../send.ts";
import { copyLink } from "../tell.ts";
import { loadPosts, News, type Post } from "../news/News.tsx";
import { best, followItems, followWord, friends, status, strangers, toggle, type Bond } from "./bond.ts";
import { mount } from "../mount.ts";
import { TeamCards, teamSorts } from "./Teams.tsx";
import { esc, nickname } from "../page.ts";

export type Person = { name: string; nick?: string; bio: string; img?: string; banner?: string; effect?: string; online?: number };
type FollowedTeam = { name: string; bio: string; img?: string; you: number };
type View = "friends" | "followers" | "following";
type Props = {
  user?: string;
  nick?: string;
  img?: string;
  paid?: boolean;
  moderator?: boolean;
  who: Person & { joined: Date; posts: number; comments: number };
  programs: (CardInfo & { likes: number; at: Date; fork: boolean; pinned: boolean })[];
  teams: TeamInfo[];
  followedTeams?: FollowedTeam[];
  followTeam?: (name: string, on: boolean) => Promise<string>;
  people: Person[];
  lists: Record<View, string[]>; // not used on your own profile, your bonds already say it
  bonds: Record<string, Bond>;
  save?: (to: Person) => Promise<{ data: Partial<Person>; error: string }>;
  pin?: (id: string, on: boolean) => Promise<string>;
  follow?: (name: string, b: Bond) => Promise<string>;
  blocked?: boolean;
  block?: (on: boolean) => Promise<string>;
  reported?: boolean;
  report?: (reason: string, details: string) => Promise<string>;
};

const step = 24;
const filters = { programs: ["Recent", "Top", "Forks", "Collabs"], posts: ["Recent", "Top"], comments: ["Recent", "Top"], teams: teamSorts, liked: ["Recent", "Top"] };
type Kind = keyof typeof filters;
const allKinds = Object.keys(filters) as Kind[];
const views: View[] = ["friends", "followers", "following"];
const reasons = ["The picture isn't appropriate", "The banner isn't appropriate", "The username, nickname or bio isn't appropriate", "Pretending to be someone else", "Under 13", ...urgent, "Something else"];

export function Profile({ user, nick, img, paid, moderator, who: start, programs: startPrograms, teams, followedTeams = [], followTeam, people, lists, bonds: old, save, pin, follow, blocked, block, reported, report }: Props) {
  const [who, setWho] = useState(start);
  const [programs, setPrograms] = useState(startPrograms);
  const [bonds, setBonds] = useState(old);
  const [theirTeams, setTheirTeams] = useState(followedTeams);
  const [hash, setHash] = useState(location.hash);
  const [sort, setSort] = useState("Recent");
  const [max, setMax] = useState(step);
  const [hidden, setHidden] = useState<"reported" | "blocked" | undefined>(blocked ? "blocked" : reported ? "reported" : undefined);
  const setBlock = async (on: boolean) => {
    const error = await block?.(on);
    if (error) return error;
    if (on) setBond(start.name, strangers);
    setHidden(on ? "blocked" : undefined);
  };
  const mine = !!user && user === start.name, shown = who.nick || who.name;
  const bond = bonds[start.name] ?? strangers;
  const kinds = mine ? allKinds : allKinds.filter(k => k !== "liked");
  const view = views.find(v => hash === "#" + v), kind = kinds.find(k => hash === "#" + k) ?? "programs";
  const choices = kind === "programs" && mine && (paid || programs.some(p => p.private)) ? [...filters.programs, "Private"] : filters[kind];
  const filter = choices.includes(sort) ? sort : "Recent";

  useEffect(() => {
    const look = () => setHash(location.hash);
    addEventListener("hashchange", look);
    return () => removeEventListener("hashchange", look);
  }, []);

  const setBond = (name: string, b: Bond) => setBonds(all => ({ ...all, [name]: b }));
  const busy = useRef(new Set<string>());
  const setFollow = async (name: string, b: Bond) => {
    if (busy.current.has(name)) return "";
    busy.current.add(name);
    const before = bonds[name] ?? strangers;
    setBond(name, b);
    const error = await follow?.(name, b);
    busy.current.delete(name);
    if (error) { setBond(name, before); tell(error); }
    return error ?? "";
  };

  const setTeam = async (name: string, on: boolean) => {
    const put = (you: number) => setTheirTeams(all => all.map(t => t.name === name ? { ...t, you } : t));
    put(+on);
    const error = await followTeam?.(name, on);
    if (error) { put(+!on); tell(error); }
  };

  const setPin = async (id: string, pinned: boolean) => {
    const put = (pinned: boolean) => setPrograms(all => all.map(p => p.id === id ? { ...p, pinned } : p));
    put(pinned);
    const error = await pin?.(id, pinned);
    if (error) { put(!pinned); tell(error); }
  };

  const list = (v: View) => {
    const has = ({ you, them }: Bond) => v === "friends" ? you > 0 && them > 0 : v === "followers" ? them > 0 : you > 0;
    if (mine) return Object.keys(bonds).filter(n => has(bonds[n]!));
    const you = user && has({ you: bond.them, them: bond.you }) ? [user] : []; // from their side
    return [...you, ...lists[v].filter(n => n !== user)];
  };
  const teamsIn = (v: View) => v === "following" ? theirTeams.filter(t => !mine || t.you) : [];
  const rank = (n: string) => { const b = bonds[n] ?? strangers; return best(b) ? 2 : friends(b) ? 1 : 0; };
  // only listed when you open it, so people don't vanish while you're unfollowing
  const listed = useMemo(() => view && list(view).sort((a, b) => rank(b) - rank(a)), [view]);
  const listedTeams = useMemo(() => view ? teamsIn(view).map(t => t.name) : [], [view]);

  const sorted = programs.filter(p => filter === "Private" ? p.private : filter === "Forks" ? p.fork : filter !== "Collabs" || p.by !== who.name).sort((a, b) => +b.pinned - +a.pinned || (filter === "Top" ? b.likes - a.likes : +b.at - +a.at));
  const total = (key: "likes" | "forks") => programs.reduce((n, p) => n + (p[key] ?? 0), 0);
  const stats: [number, string, string][] = [
    [programs.length, "program", "programs"], [total("likes") - programs.length, "thumbs-up", "thumbs-up"], [total("forks"), "fork", "forks"],
    [who.posts, "post", "posts"], [who.comments, "comment", "comments"],
  ];

  const items: Item[] = [["Copy Link", () => copyLink(location.href.split("#")[0]!)]];
  if (user && !mine) items.push(...followItems(bond, b => setFollow(start.name, b)), ["Block", () => sure(`Block ${shown}?`, "Block", { save: () => setBlock(true) })]);
  if (!mine) items.push(["Report", () => askReport("profile", shown, async (reason, details) => {
    const error = await report?.(reason, details);
    if (!error) setHidden("reported");
    return error;
  }, reasons)]);

  if (hidden) return (
    <p className="quiet">
      {hidden === "blocked" ? `You blocked ${shown}.` : "You reported this profile."}{" "}
      <button className="link" onClick={e => hidden === "blocked" ? send(e.currentTarget, async () => ({ error: await setBlock(false) })) : setHidden(undefined)}>{hidden === "blocked" ? "Unblock" : "Show It"}</button>
    </p>
  );

  return <>
    <header className="profile-top">
      {who.banner && <img className="profile-banner" src={who.banner} alt="" />}
      <div className="profile-who">
        <Avatar name={shown} img={who.img} />
        <div className="profile-name">
          <h1><Nick text={shown} effect={who.effect} /></h1>
          <span className="quiet">@{who.name}{user && !mine && status(bond) && " · " + status(bond)}{!!who.online && " · Online"}</span>
        </div>
        <div className="profile-do">
          {mine && <button className="btn btn-second" aria-label="Edit" onClick={() => edit(who, programs.filter(p => !p.private), async to => {
              const saved = await save?.(to);
              if (!saved?.error) setWho({ ...who, ...to, ...saved?.data }); // what the word filter left
              return saved?.error;
            }, paid, moderator)}><span><Icon svg={icons.pencil} /><span className="word">Edit</span></span></button>}
          {user && !mine && <button className={"btn " + (bond.you ? "btn-second" : "btn-main")} onClick={() => setFollow(start.name, toggle(bond))}><span>{followWord(bond)}</span></button>}
          <button className="btn btn-icon" aria-label={"Options for " + shown} aria-haspopup="menu" onClick={e => openMenu(e.currentTarget, items)}><Icon svg={icons.dots} /></button>
        </div>
      </div>
      {who.bio && <p className="profile-bio">{who.bio}</p>}
      <nav className="profile-stats" aria-label="People">
        {views.map(v => {
          const n = list(v).length + teamsIn(v).length;
          return <a key={v} href={"#" + v} aria-current={v === view ? "page" : undefined}><b>{compact(n)}</b> {n === 1 && v !== "following" ? v.slice(0, -1) : v}</a>;
        })}
      </nav>
      <p className="profile-stats quiet">
        {stats.map(([n, one, many]) => <span key={many} title={String(n)}><b>{compact(n)}</b> {n === 1 ? one : many}</span>)}
        <span title={who.joined.toLocaleDateString()}>Joined {who.joined.toLocaleDateString("en", { month: "long", year: "numeric" })}</span>
      </p>
    </header>

    <div className="page-top">
      {view ? <>
        <h2>{view[0]!.toUpperCase() + view.slice(1)}</h2>
        <a className="btn" href="#programs"><span>Back to Programs</span></a>
      </> : <nav className="tabs" aria-label="What they made">
        {kinds.map(k => <a key={k} className="btn" href={"#" + k} aria-current={k === kind ? "page" : undefined}><span>{k[0]!.toUpperCase() + k.slice(1)}</span></a>)}
      </nav>}
      {!view && (kind === "programs" ? programs.length : kind === "teams" ? teams.length : kind === "liked" ? 2 : who[kind]) > 1 && (
        <Picks label="Sort" words={choices} now={filter} onPick={s => { setSort(s); setMax(step); }} />
      )}
    </div>

    {listed ? <>
      {!listed.length && !listedTeams.length && <p className="none">Nobody yet.</p>}
      <ul className="person-list">
        {listed.map(n => {
          const p = people.find(x => x.name === n) ?? { name: n, bio: "" } as Person;
          const b = bonds[n] ?? strangers;
          return (
            <li key={n}>
              <Avatar name={p.nick || n} img={p.img} who={n} />
              <div>
                <PersonLink name={n} nick={p.nick} /> <span className="quiet">{n === user ? "You" : [user && status(b), p.online && "Online"].filter(Boolean).join(" · ")}</span>
                {p.bio && <p className="quiet">{p.bio}</p>}
              </div>
              {user && n !== user && <button className="btn btn-second" aria-label={`${followWord(b)} ${p.nick || n}`} onClick={() => setFollow(n, toggle(b))}><span>{followWord(b)}</span></button>}
            </li>
          );
        })}
        {theirTeams.filter(t => listedTeams.includes(t.name)).map(t => (
          <li key={"team " + t.name}>
            <Avatar name={t.name} img={t.img} />
            <div>
              <a href={"/team/" + encodeURIComponent(t.name)}>{t.name}</a> <span className="quiet">Team</span>
              {t.bio && <p className="quiet">{t.bio}</p>}
            </div>
            {user && <button className="btn btn-second" aria-label={`${t.you ? "Unfollow" : "Follow"} ${t.name}`} onClick={() => setTeam(t.name, !t.you)}><span>{t.you ? "Unfollow" : "Follow"}</span></button>}
          </li>
        ))}
      </ul>
    </> : kind === "posts" ? <Posts key={filter} by={who.name} sort={filter} show={start => <News user={user} nick={nick} img={img} bonds={bonds} follow={setFollow} programs={mine ? programs.filter(p => !p.private) : []} start={start} plain saves onRemove={() => setWho(who => ({ ...who, posts: who.posts - 1 }))} />} />
    : kind === "comments" ? <Comments key={filter} by={who.name} sort={filter} />
    : kind === "teams" ? <TeamCards teams={teams} sort={filter} mine={mine} />
    : kind === "liked" ? <Liked sort={filter} /> : <>
      {!sorted.length && <p className="none">No {filter === "Private" ? "private programs" : filter === "Forks" || filter === "Collabs" ? filter.toLowerCase() : "programs"} yet.</p>}
      <div className="cards">{sorted.slice(0, max).map(p => <Card key={p.url} {...p} byNick={p.by === who.name ? who.nick : p.byNick} onPin={mine ? () => setPin(p.id!, !p.pinned) : undefined} />)}</div>
      {sorted.length > max && <button className="btn btn-second show-more" onClick={() => setMax(max + step)}><span>Show More</span></button>}
    </>}

  </>;
}

function Posts({ by, sort, show }: { by: string; sort: string; show: (start: Post[]) => ReactNode }) {
  const [got, setGot] = useState<Post[]>();
  useEffect(() => void loadPosts({ by, sort: sort.toLowerCase() }).then(({ posts, error }) => tell(error) || setGot(posts)), []);
  return got && show(got);
}

function Liked({ sort }: { sort: string }) {
  const [all, setAll] = useState<(CardInfo & { likes: number })[]>();
  const [max, setMax] = useState(step);
  useEffect(() => setMax(step), [sort]);
  useEffect(() => void api("/programs/liked").then(({ data, error }) => tell(error) || setAll(data.map((p: any) => ({ ...p, url: "/program/" + p.id })))), []);
  if (!all) return null;
  return <>
    {!all.length && <p className="none">No liked programs yet.</p>}
    <div className="cards">{(sort === "Top" ? all.toSorted((a, b) => b.likes - a.likes) : all).slice(0, max).map(p => <Card key={p.url} {...p} />)}</div>
    {all.length > max && <button className="btn btn-second show-more" onClick={() => setMax(max + step)}><span>Show More</span></button>}
  </>;
}

type Said = { id: number; text: string; created: number; edited?: number; reply: number; program?: string; programName?: string; lesson?: string; postBy?: string; postNick?: string; score: number };

function Comments({ by, sort }: { by: string; sort: string }) {
  const [all, setAll] = useState<Said[]>();
  const [more, setMore] = useState(false);
  const page = useRef(0);
  const load = async () => {
    const { data, error } = await api(`/people/${by}/comments?sort=${sort.toLowerCase()}&page=${page.current}`);
    if (error) return { error };
    page.current++;
    setAll((old = []) => [...old, ...data.comments.filter((c: Said) => !old.some(o => o.id === c.id))]);
    setMore(data.more);
    return {};
  };
  useEffect(() => void load().then(got => tell(got.error)), []);
  return <>
    {all?.length === 0 && <p className="none">No comments yet.</p>}
    <ul className="history discussion">
      {all?.map(c => {
        const at = new Date(c.created);
        return (
          <li key={c.id}>
            <div className="comment-top">
              <a href={(c.program ? `/program/${c.program}/discussion` : c.lesson ? lessonAt(c.lesson) : "/") + "#comment-" + c.id}>{c.programName ?? (c.lesson ? lessonName(c.lesson) : `${c.postNick || c.postBy}'s post`)}</a>
              <span className="quiet"><time dateTime={at.toISOString()} title={at.toLocaleString()}>{ago(at)}</time>{!!c.edited && " (edited)"}{!!c.reply && " · Reply"}</span>
              {!c.reply && <span className="quiet votes" title="Score"><Icon svg={icons.thumbUp} />{Math.max(0, c.score)}</span>}
            </div>
            <Text text={c.text} />
          </li>
        );
      })}
    </ul>
    {more && <button className="btn btn-second show-more can-load" onClick={e => send(e.currentTarget, load)}><span>Show More</span></button>}
  </>;
}

const edit = (who: Person & { joined: Date }, programs: CardInfo[], onSave: (to: Person) => Promise<string | undefined>, paid?: boolean, moderator?: boolean) => {
  const was = who.effect ?? "", now = was && effectIn(was), [first = "#1f8fff", second = "#b44dff"] = colorsOf(was);
  const { beta, mod, ...most } = effects, value = (box: HTMLElement, name: string) => box.querySelector<HTMLInputElement>(`[name=${name}]`)!.value;
  const lookFrom = (effect: string, one: string, two: string) => effect === "color" ? one : Object.hasOwn(effects, effect) ? `${one} ${two} ${effect}` : effect;
  const all = { "": "None", color: "Color Only", ...most, rainbow: "Rainbow", ...isBeta(who.joined) && { beta }, ...moderator && { mod } };
  const images = pickImages(programs, who);
  // the box shows the name in its color and effect, on top of what you type. A name too long for the box shows plain while you're in it, since it scrolls
  const showLook = (box: HTMLElement) => {
    const input = box.querySelector<HTMLInputElement>("[name=nick]")!, effect = value(box, "effect"), one = value(box, "color"), two = value(box, "color2"), look = lookFrom(effect, one, two);
    box.querySelector<HTMLInputElement>("[name=color]")!.disabled = !effect || effect === "rainbow";
    box.querySelector<HTMLInputElement>("[name=color2]")!.disabled = !Object.hasOwn(effects, effect);
    for (const n of box.querySelectorAll<HTMLElement>("select .nick-own")) { n.style.setProperty("--own", one); n.style.setProperty("--own2", two); }
    const isPlain = !look || input === document.activeElement && input.scrollWidth > input.clientWidth;
    input.nextElementSibling?.remove();
    if (!isPlain) input.insertAdjacentHTML("afterend", nickname(input.value || who.name, look));
  };
  const nick = `<label>Nickname <span class="nick-box"><input name="nick" value="${esc(who.nick ?? "")}" maxlength="30" placeholder="${esc(who.name)}" autocomplete="off"></span></label>`;
  return ask(`<h2>Edit Your Profile</h2>${images.html}
    ${paid ? `<div class="ask-row nick-row">${nick}<label>Effect <select name="effect"><button><selectedcontent></selectedcontent></button>${Object.entries(all).map(([key, word]) => `<option value="${key}" ${now === key ? "selected" : ""}>${nickname(word, lookFrom(key, first, second))}</option>`).join("")}</select></label>
      <label>Colors <input type="color" name="color" value="${first}"></label><label>&nbsp;<input type="color" name="color2" value="${second}" aria-label="Second color"></label></div>` : nick}
    <label>Bio <textarea name="bio" rows="3" maxlength="200">\n${esc(who.bio ?? "")}</textarea></label>
    <p class="quiet">Don't share your real name, school or where you live.</p>${buttons("Save")}`, {
    wide: true,
    fill: box => {
      images.fill(box);
      if (paid) for (const on of ["input", "focusin", "focusout"]) box.addEventListener(on, () => requestAnimationFrame(() => showLook(box)));
      if (paid) showLook(box);
    },
    save: get => onSave({ name: who.name, nick: get("nick"), bio: get("bio"), img: get("img"), banner: get("banner"), ...(paid && { effect: lookFrom(get("effect"), get("color") || first, get("color2") || second) }) }),
  });
};

export const openProfile = (box: HTMLElement, props: Props) => mount(box, <Profile {...props} />);
