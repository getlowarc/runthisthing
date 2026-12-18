// Someone's profile: who they are, their programs, and the people they know
import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { createRoot } from "react-dom/client";
import { urgent } from "../../reasons.ts";
import { Avatar, Card, compact, PersonLink, type Program } from "../Card.tsx";
import { tell } from "../comments/Discussion.tsx";
import { Ask, showModal } from "../comments/parts.tsx";
import { Icon } from "../editor/Icon.tsx";
import * as icons from "../icons.ts";
import { Menu, type Item } from "../Menu.tsx";
import { best, followItems, followWord, friends, status, strangers, toggle, type Bond } from "./bond.ts";

export type Person = { name: string; nick?: string; bio: string; img?: string; banner?: string };
type View = "friends" | "followers" | "following";
type Props = {
  user?: string;
  who: Person & { joined: Date; posts: number; comments: number };
  programs: (Program & { likes: number; at: Date })[];
  people: Person[];
  lists: Record<View, string[]>; // not used on your own profile, your bonds already say it
  bonds: Record<string, Bond>;
  save?: (to: Person) => Promise<string>;
  follow?: (name: string, b: Bond) => Promise<string>;
  blocked?: boolean;
  block?: (on: boolean) => Promise<string>;
  reported?: boolean;
  report?: (reason: string, details: string) => Promise<string>;
};

const step = 24;
const views: View[] = ["friends", "followers", "following"];
const reasons = ["The picture isn't appropriate", "The banner isn't appropriate", "The username, nickname or bio isn't appropriate", "Pretending to be someone else", "Under 13", ...urgent, "Something else"];

export function Profile({ user, who: start, programs, people, lists, bonds: old, save, follow, blocked, block, reported, report }: Props) {
  const [who, setWho] = useState(start);
  const [bonds, setBonds] = useState(old);
  const [hash, setHash] = useState(location.hash);
  const [sort, setSort] = useState<"Recent" | "Top">("Recent");
  const [max, setMax] = useState(step);
  const [menu, setMenu] = useState<{ x: number; y: number }>();
  const [asking, setAsking] = useState<"edit" | "report" | "block">();
  const [hidden, setHidden] = useState<"reported" | "blocked" | undefined>(blocked ? "blocked" : reported ? "reported" : undefined);
  const setBlock = async (on: boolean) => {
    const error = await block?.(on);
    if (error) return tell(error);
    if (on) setBond(start.name, strangers);
    setHidden(on ? "blocked" : undefined);
  };
  const mine = !!user && user === start.name, shown = who.nick || who.name;
  const bond = bonds[start.name] ?? strangers;
  const view = views.find(v => hash === "#" + v);

  useEffect(() => {
    const look = () => setHash(location.hash);
    addEventListener("hashchange", look);
    return () => removeEventListener("hashchange", look);
  }, []);

  const setBond = (name: string, b: Bond) => setBonds(all => ({ ...all, [name]: b }));
  const busy = useRef(false);
  const setFollow = async (name: string, b: Bond) => {
    if (busy.current) return;
    busy.current = true;
    const before = bonds[name] ?? strangers;
    setBond(name, b);
    const error = await follow?.(name, b);
    busy.current = false;
    if (error) { setBond(name, before); tell(error); }
  };

  const list = (v: View) => {
    const has = ({ you, them }: Bond) => v === "friends" ? you > 0 && them > 0 : v === "followers" ? them > 0 : you > 0;
    if (mine) return Object.keys(bonds).filter(n => has(bonds[n]!));
    const you = user && has({ you: bond.them, them: bond.you }) ? [user] : []; // from their side
    return [...you, ...lists[v].filter(n => n !== user)];
  };
  const rank = (n: string) => { const b = bonds[n] ?? strangers; return best(b) ? 2 : friends(b) ? 1 : 0; };
  // only listed when you open it, so people don't vanish while you're unfollowing
  const listed = useMemo(() => view && list(view).sort((a, b) => rank(b) - rank(a)), [view]);

  const sorted = programs.toSorted((a, b) => sort === "Top" ? b.likes - a.likes : +b.at - +a.at);
  const total = (key: "likes" | "forks") => programs.reduce((n, p) => n + (p[key] ?? 0), 0);
  const stats: [number, string, string][] = [
    [programs.length, "program", "programs"], [total("likes"), "thumbs-up", "thumbs-up"], [total("forks"), "fork", "forks"],
    [who.posts, "post", "posts"], [who.comments, "comment", "comments"],
  ];

  const showMenu = (e: MouseEvent) => {
    const at = e.currentTarget.getBoundingClientRect();
    setMenu({ x: at.right - 170, y: at.bottom + 4 });
  };
  const items: Item[] = [["Copy link", () => navigator.clipboard.writeText(location.href.split("#")[0]!)]];
  if (user && !mine) items.push(...followItems(bond, b => setFollow(start.name, b)), ["Block", () => setAsking("block")]);
  if (!mine) items.push(["Report", () => setAsking("report")]);

  if (hidden) return (
    <p className="quiet">
      {hidden === "blocked" ? `You blocked ${shown}.` : "You reported this profile."}{" "}
      <button className="link" onClick={() => hidden === "blocked" ? setBlock(false) : setHidden(undefined)}>{hidden === "blocked" ? "Unblock" : "Show it"}</button>
    </p>
  );

  return <>
    <header className={"profile-top" + (who.banner ? " has-banner" : "")}>
      {who.banner && <img className="profile-banner" src={who.banner} alt="" />}
      <div className="profile-who">
        <Avatar name={shown} img={who.img} />
        <div className="profile-name">
          <h1>{shown}</h1>
          <span className="quiet">@{who.name}{user && !mine && status(bond) && " · " + status(bond)}</span>
        </div>
        <div className="profile-do">
          {mine && <button className="btn btn-second" onClick={() => setAsking("edit")}><span>Edit</span></button>}
          {user && !mine && <button className={"btn " + (bond.you ? "btn-second" : "btn-main")} onClick={() => setFollow(start.name, toggle(bond))}><span>{followWord(bond)}</span></button>}
          <button className="btn btn-icon" aria-label={"Options for " + shown} aria-haspopup="menu" onClick={showMenu}><Icon svg={icons.dots} /></button>
        </div>
      </div>
      {who.bio && <p className="profile-bio">{who.bio}</p>}
      <nav className="profile-stats" aria-label="People">
        {views.map(v => {
          const n = list(v).length;
          return <a key={v} href={"#" + v} aria-current={v === view ? "page" : undefined}><b>{compact(n)}</b> {n === 1 && v !== "following" ? v.slice(0, -1) : v}</a>;
        })}
      </nav>
      <p className="profile-stats quiet">
        {stats.map(([n, one, many]) => <span key={many} title={String(n)}><b>{compact(n)}</b> {n === 1 ? one : many}</span>)}
        <span title={who.joined.toLocaleDateString()}>Joined {who.joined.toLocaleDateString("en", { month: "long", year: "numeric" })}</span>
      </p>
    </header>

    <div className="page-top">
      <h2>{view ? view[0]!.toUpperCase() + view.slice(1) : "Programs"}</h2>
      {view ? <a className="btn" href="#programs"><span>Back to programs</span></a> : programs.length > 1 && (
        <div className="tabs">
          {(["Recent", "Top"] as const).map(s => (
            <button key={s} className={"btn" + (s === sort ? " is-selected" : "")} aria-pressed={s === sort} onClick={() => { setSort(s); setMax(step); }}><span>{s}</span></button>
          ))}
        </div>
      )}
    </div>

    {listed ? <>
      {!listed.length && <p className="quiet">Nobody yet.</p>}
      <ul className="person-list">
        {listed.map(n => {
          const p = people.find(x => x.name === n) ?? { name: n, bio: "" } as Person;
          const b = bonds[n] ?? strangers;
          return (
            <li key={n}>
              <Avatar name={p.nick || n} img={p.img} />
              <div>
                <PersonLink name={n} nick={p.nick} /> <span className="quiet">{n === user ? "You" : user && status(b)}</span>
                {p.bio && <p className="quiet">{p.bio}</p>}
              </div>
              {user && n !== user && <button className="btn btn-second" aria-label={`${followWord(b)} ${p.nick || n}`} onClick={() => setFollow(n, toggle(b))}><span>{followWord(b)}</span></button>}
            </li>
          );
        })}
      </ul>
    </> : <>
      {!programs.length && <p className="quiet">No programs yet.</p>}
      <div className="cards">{sorted.slice(0, max).map(p => <Card key={p.url} {...p} byNick={p.by === who.name ? who.nick : p.byNick} />)}</div>
      {sorted.length > max && <button className="btn btn-second show-more" onClick={() => setMax(max + step)}><span>Show more</span></button>}
    </>}

    {menu && <Menu {...menu} items={items} onClose={() => setMenu(undefined)} />}
    {asking === "edit" && <Edit who={who} programs={programs} onClose={() => setAsking(undefined)} onSave={async to => {
      const error = await save?.(to);
      if (!error) setWho({ ...who, ...to });
      return error;
    }} />}
    {asking === "report" && <Ask what="report" thing="profile" by={shown} reasons={reasons} onClose={() => setAsking(undefined)} onReport={async (reason, details) => {
      const error = await report?.(reason, details);
      if (error) tell(error);
      else setHidden("reported");
    }} />}
    {asking === "block" && (
      <dialog className="ask" ref={showModal} aria-labelledby="ask" onClose={() => setAsking(undefined)}>
        <p id="ask">Block {shown}?</p>
        <form method="dialog">
          <button className="btn btn-second"><span>Cancel</span></button>
          <button className="btn btn-danger" onClick={() => setBlock(true)}><span>Block</span></button>
        </form>
      </dialog>
    )}
  </>;
}

type EditProps = { who: Person; programs: Program[]; onClose: () => void; onSave: (to: Person) => Promise<string | undefined> };

// pictures come from your programs' thumbnails, so nobody can upload anything
function Edit({ who, programs, onClose, onSave }: EditProps) {
  const [error, setError] = useState<string>();
  const images = [...new Set([who.img, who.banner, ...programs.map(p => p.img)])].filter(img => !!img) as string[];
  const nameOf = (img: string) => programs.find(p => p.img === img)?.name ?? "The one you have now";
  const choose = (name: "img" | "banner", label: string) => (
    <fieldset>
      <legend>{label}</legend>
      <div className="image-picks">
        {["", ...images].map((img, i) => (
          <label key={img} title={i ? nameOf(img) : "None"}>
            <input type="radio" name={name} value={img} defaultChecked={img === (who[name] ?? "")} />
            {img ? <img src={img} alt={nameOf(img)} /> : <span>None</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
  const save = async (e: FormEvent<HTMLFormElement>) => {
    if (!(e.nativeEvent as SubmitEvent).submitter?.dataset.send) return;
    const get = (key: string) => String(new FormData(e.currentTarget).get(key) ?? "").trim();
    e.preventDefault();
    const box = e.currentTarget.closest("dialog")!;
    const problem = await onSave({ name: who.name, nick: get("nick"), bio: get("bio"), img: get("img"), banner: get("banner") });
    if (problem) setError(problem);
    else box.close();
  };

  return (
    <dialog className="ask edit-profile" ref={showModal} aria-label="Edit your profile" onClose={onClose}>
      <form method="dialog" onSubmit={save}>
        {images.length > 0 && <>{choose("img", "Picture")}{choose("banner", "Banner")}</>}
        <label>Nickname <input name="nick" defaultValue={who.nick} maxLength={30} placeholder={who.name} autoComplete="off" /></label>
        <label>Bio <textarea name="bio" rows={3} maxLength={200} defaultValue={who.bio} /></label>
        <p className="quiet">Don't share your real name, school or where you live.</p>
        {error && <p className="account-error" role="alert">{error}</p>}
        <button type="button" className="btn btn-second" onClick={e => e.currentTarget.closest("dialog")!.close()}><span>Cancel</span></button>
        <button className="btn btn-main" data-send="yes"><span>Save</span></button>
      </form>
    </dialog>
  );
}

export const openProfile = (box: HTMLElement, props: Props) => {
  const root = createRoot(box);
  root.render(<Profile {...props} />);
  return root;
};
