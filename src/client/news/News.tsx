// The News page: posts and activity from people you follow
import { useEffect, useReducer, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "../account/account.ts";
import { ago } from "../ago.ts";
import { Avatar, PersonLink, Picks, Picture, type CardInfo } from "../Card.tsx";
import { CommentBox } from "../comments/CommentBox.tsx";
import { Discussion, loadComments, tell, type Comment } from "../comments/Discussion.tsx";
import { stopEditing, Text, Votes } from "../comments/parts.tsx";
import { Icon } from "../editor/Icon.tsx";
import * as icons from "../icons.ts";
import { openMenu, type Item as MenuItem } from "../menu.ts";
import { copyLink } from "../tell.ts";
import { best, followItems, status, strangers, type Bond } from "../people/bond.ts";
import { feed, type Item } from "./feed.ts";
import { siteAvatar } from "../page.ts";
import { askPost, PickProgram, site, teamPrograms } from "./PostForm.tsx";
import { askInvite, askReport, sure } from "../popup.ts";
import { mount } from "../mount.ts";
import { again } from "../visit.ts";

export type Post = Item & {
  id: string;
  text: string;
  team?: string;
  img?: string;
  byEffect?: string;
  program?: CardInfo;
  comments?: Comment[]; // real ones load when you open them
  count?: number;
  bond?: Bond;
  linked?: string; // the link to one of its comments you came here with
  edited?: Date;
  muted?: boolean;
  hidden?: "hid" | "reported";
  answer?: (yes: boolean) => Promise<string>;
  owning?: boolean; // the invite is to be the owner
};
type Props = { user?: string; nick?: string; img?: string; bonds: Record<string, Bond>; programs: CardInfo[]; start: Post[]; teams?: string[]; plain?: boolean; saves?: boolean; onRemove?: () => void; follow?: (name: string, b: Bond) => Promise<string> };
type Change = (id: string, to: Partial<Post>) => Promise<string>;

const step = 15;
const sorts = ["Recent", "Trending"] as const;

export async function loadPosts({ team = "", by = "", sort = "" } = {}): Promise<{ posts: Post[]; error: string }> {
  const [, kind, id] = /^#(post|comment)-(\d+)$/.exec(location.hash) ?? [];
  const { data, error } = await api(`/posts?${new URLSearchParams({ team, by, sort })}${kind ? `&${kind}=${id}` : ""}`);
  return { error, posts: error ? [] : data.map((p: any) => ({
    id: String(p.id), by: p.by, byNick: p.byNick, byEffect: p.byEffect, img: p.img, at: new Date(p.created), edited: p.edited ? new Date(p.edited) : undefined, text: p.text, team: p.team ?? undefined,
    up: p.up, down: p.down, bond: { you: p.you, them: p.them }, vote: p.vote ?? undefined, muted: !!p.muted, count: p.count, from: p.fromSite ? "site" : undefined, linked: p.linked ? location.hash : undefined,
    program: p.program ? { id: p.program, name: p.programName, by: p.programBy, byNick: p.programNick, img: p.programImg, type: p.programType, url: "/program/" + p.program } : undefined,
  })) };
}

// Without saves it only changes this page. Plain is just the posts, in the order they come
export function News({ user, nick, img, bonds: old, programs, start, teams = [], plain, saves, onRemove, follow }: Props) {
  const [bonds, setBonds] = useState(old);
  useEffect(() => setBonds(old), [old]);
  const [sort, setSort] = useState<typeof sorts[number]>("Recent");
  const sorted = (posts: Post[], by: typeof sort) => {
    if (by === "Recent") return posts.toSorted((a, b) => +b.at - +a.at);
    return feed(posts, Object.keys(bonds).filter(n => best(bonds[n]!)));
  };
  // only sorted when you pick one, so posts don't jump around when you follow someone
  const [all, setAll] = useState(() => plain ? start : sorted(start, sort));
  const [max, setMax] = useState(step);
  const [hash, setHash] = useState(location.hash);
  const [, tick] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    const timer = setInterval(tick, 60000);
    const look = () => {
      if (saves && /^#(post|comment)-/.test(location.hash) && !document.getElementById(location.hash.slice(1))) return again(); // it isn't loaded yet
      setHash(location.hash);
    };
    addEventListener("hashchange", look);
    return () => { clearInterval(timer); removeEventListener("hashchange", look); };
  }, []);

  useEffect(() => {
    const at = all.findIndex(p => isAt(p, hash));
    if (at >= max) setMax(at + 1);
  }, [hash]);

  const save = async (path: string, body: object, method: string) => saves ? api("/posts" + path, body, method) : { data: {} as any, error: "" };
  const set = (id: string, to: Partial<Post>) => setAll(old => old.map(p => p.id === id ? { ...p, ...to } : p));
  const change: Change = async (id, to) => {
    const before = all.find(p => p.id === id)!;
    set(id, to);
    if (before.hidden === "reported") return ""; // showing it again doesn't take back the report
    const { data, error } = await save("/" + id, "vote" in to ? { vote: to.vote ?? 0 } : "hidden" in to ? { hidden: !!to.hidden } : "text" in to ? { text: to.text, ..."program" in to && { program: to.program?.id ?? null } } : to, "PATCH");
    if (error) set(id, Object.fromEntries(Object.keys(to).map(k => [k, before[k as keyof Post]])));
    else if (data?.text) set(id, { text: data.text }); // what the word filter left
    return error;
  };
  const send = async (text: string, program?: CardInfo, team?: string) => {
    const from = team === site ? "site" : undefined;
    if (from) team = undefined;
    const { data, error } = await save("", { text, program: program?.id, team, official: !!from }, "POST");
    if (error) return error;
    setAll(old => [{ id: String(data.id ?? crypto.randomUUID()), by: user!, byNick: nick, byEffect: data.byEffect, img, at: new Date(data.created ?? Date.now()), text: data.text ?? text, program, team, from, up: 0, down: 0, count: 0, comments: saves ? undefined : [] }, ...old]);
    return "";
  };
  const remove = async (p: Post) => {
    const { error } = await save("/" + p.id, {}, "DELETE");
    if (error) return error;
    setAll(old => old.filter(o => o.id !== p.id));
    onRemove?.();
  };
  const report = async (p: Post, reason: string, details: string) => {
    const { error } = await save(`/${p.id}/report`, { reason, details }, "POST");
    if (!error) set(p.id, { hidden: "reported" });
    return error;
  };
  const ask = async (what: "delete" | "report", p: Post) => {
    if (what === "report") await askReport("post", p.byNick || p.by, (reason, details) => report(p, reason, details));
    else await sure("Delete this post? You can't undo this.", "Delete", { save: () => remove(p) });
  };

  const picker = all.length > 1 && (
    <Picks label="Sort" words={sorts} now={sort} onPick={s => { setSort(s); setAll(old => sorted(old, s)); }} />
  );

  return (
    <div className="discussion feed">
      {!plain && createPortal(<div className="feed-do">
        {picker}
        {user && <button className="btn btn-main" aria-haspopup="dialog" onClick={() => askPost({ user, nick, programs, teams, onSend: send })}><span><Icon svg={icons.plus} />New Post</span></button>}
      </div>, document.querySelector(".page-top")!)}
      {!plain && !user && <Welcome />}
      {plain && !all.length && <p className="none">No posts yet.</p>}

      {all.slice(0, max).map(p => p.did
        ? <Activity key={p.id} {...p} gone={() => setAll(old => old.filter(o => o.id !== p.id))} />
        : <One key={p.id} post={p} hash={hash} user={user} nick={nick} img={img} programs={programs} saves={saves} bond={bonds[p.by] ?? strangers} change={to => change(p.id, to)} setBond={async b => {
            const before = bonds[p.by] ?? strangers;
            setBonds(all => ({ ...all, [p.by]: b }));
            const error = await follow?.(p.by, b);
            if (error) { setBonds(all => ({ ...all, [p.by]: before })); tell(error); }
          }} ask={what => ask(what, p)} />)}
      {all.length > max && <button className="btn btn-second show-more" onClick={() => setMax(max + step)}><span>Show More</span></button>}
      {!plain && user && all.length <= max && <Welcome user={user} />}
    </div>
  );
}

const SiteAvatar = () => <span className="icon-box" dangerouslySetInnerHTML={{ __html: siteAvatar }} />;

/** The program official posts use, on the runthisthing account */
const logo = { name: "RunThisThing Logo", by: "runthisthing", type: "pjs", url: "/program/1155002b560d", img: "/api/programs/1155002b560d/thumb" };

/** On top when you're signed out, and the oldest post in everyone's News */
const Welcome = ({ user }: { user?: string }) => (
  <article className="comment post welcome" aria-label="Welcome to RunThisThing">
    <SiteAvatar />
    <div className="comment-body">
      <div className="comment-top"><b className="cut">{site}</b><span className="badge">official</span></div>
      <Thumb {...logo} />
      <div>
        <h2>Welcome to RunThisThing!</h2>
        <p>Make games, art, webpages and more, right in your browser. Share them, remix what other people made, and build things together.</p>
        <p>{user ? "Follow people you like, and their posts show up here." : "Sign up to follow people and see their posts here."}</p>
      </div>
      <div className="program-do">
        {user ? <a className="btn btn-second" href="/community"><span>Go to Community</span></a> : <>
          <a className="btn btn-main" href="/account/sign-up"><span>Sign Up</span></a>
          <a className="btn btn-second" href="/account"><span>Sign In</span></a>
        </>}
      </div>
    </div>
  </article>
);

const isAt = (p: Post, hash: string) => hash === "#post-" + p.id || hash !== "" && p.linked === hash || !!p.comments?.some(c => hash === "#comment-" + c.id);

/** The whole thumbnail, whatever shape it is. It opens the program */
const Thumb = ({ name, by, byNick, img, type, url }: CardInfo) => (
  <a className="post-pic" href={url} target="_blank" title={`${name} by ${byNick || by}`} aria-label={name}><Picture img={img} type={type} kind="post-thumb" /></a>
);

const When = ({ at }: { at: Date }) => <time dateTime={at.toISOString()} title={at.toLocaleString()}>{ago(at)}</time>;

const Activity = ({ by, byNick, img, did, program, where, text, at, answer, owning, gone }: Post & { gone: () => void }) => (
  <div className="comment activity">
    <Avatar name={byNick || by} img={img} who={by} />
    <div className="comment-body">
      <PersonLink name={by} nick={byNick} /> {did} {where && <a className="where" href={where.url}>{where.name}</a>}{where && program && " "}{program && <a href={program.url}><Picture img={program.img} type={program.type} kind="tiny-thumb" />{program.name}</a>} <span className="quiet"><When at={at} /></span>
      {text && <Text text={text} />}
      {answer && <Answer name={program?.name ?? ""} answer={answer} owning={owning} gone={gone} />}
    </div>
  </div>
);

function Answer({ name, answer, owning, gone }: { name: string; answer: NonNullable<Post["answer"]>; owning?: boolean; gone: () => void }) {
  const reply = async () => {
    const said = await askInvite(owning ? `Become the owner of ${name}?` : `Join ${name}?`, owning ? "Accept" : "Join", async yes => await answer(yes) || undefined);
    if (!said) return;
    if (said === "yes") tell(owning ? "You're the owner." : "Joined.", "good");
    gone();
  };
  return (
    <div className="program-do">
      <button className="btn btn-main" aria-haspopup="dialog" onClick={reply}><span>Answer</span></button>
    </div>
  );
}

type OneProps = {
  post: Post;
  hash: string;
  user?: string;
  nick?: string;
  img?: string;
  programs: CardInfo[];
  saves?: boolean;
  bond: Bond;
  change: (to: Partial<Post>) => Promise<string>;
  setBond: (b: Bond) => void;
  ask: (what: "delete" | "report") => void;
};

function One({ post: p, hash, user, nick, img, programs, saves, bond, change: send, setBond, ask }: OneProps) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(p.count ?? p.comments?.filter(c => !c.deleted).length);
  const [comments, setComments] = useState(p.comments);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState("");
  const [theirs, setTheirs] = useState<CardInfo[]>(); // a team's post only gets the team's programs
  const opened = useRef(open); // comments load the first time, then stay so nothing you wrote is lost
  opened.current ||= open;
  const box = useRef<HTMLElement>(null);
  const busy = useRef(false);
  const change = async (to: Partial<Post>) => {
    if (busy.current) return to.text === undefined ? "" : "That was too fast. Wait a second, then try again.";
    busy.current = true;
    const problem = await send(to);
    busy.current = false;
    if (problem && to.text === undefined) tell(problem); // the box shows its own
    return problem;
  };
  const saveTo = saves ? `/posts/${p.id}/comments` : undefined;
  const target = hash === "#post-" + p.id;
  const mine = p.by === user, shown = p.byNick || p.by;
  const stop = () => stopEditing(box.current, () => setEditing(false));
  const inside = () => isAt(p, hash) || /^#comment-\d+$/.test(hash) && !!box.current?.querySelector(hash);

  useEffect(() => {
    if (target) box.current?.scrollIntoView({ block: "center" });
    else if (inside()) setOpen(true); // Discussion scrolls to the comment itself
  }, [hash]);

  useEffect(() => {
    if (!open || comments || !saveTo) return;
    void loadComments(saveTo).then(got => tell(got.error) || setComments(got.comments));
  }, [open]);

  if (p.hidden) return (
    <article className="comment">
      <p className="quiet">{p.hidden === "hid" ? "You hid this post." : "You reported this post."} <button className="link" onClick={() => change({ hidden: undefined })}>Show It</button></p>
    </article>
  );

  const toggle = () => {
    setOpen(!open);
    if (!open || !inside()) return;
    history.replaceState(null, "", location.pathname + location.search); // so the same link works again
    dispatchEvent(new HashChangeEvent("hashchange"));
  };
  const items: MenuItem[] = [["Copy Link", () => copyLink(location.origin + "/#post-" + p.id)]];
  if (user) {
    if (!mine && p.from !== "site") items.push(...followItems(bond, setBond));
    items.push([p.muted ? "Unmute Post" : "Mute Post", () => change({ muted: !p.muted })]);
    if (mine) items.push(["Edit", () => {
      setPicked(p.program?.url ?? "");
      setEditing(true);
      if (!p.team) return;
      setTheirs(undefined);
      void teamPrograms(p.team).then(setTheirs);
    }], ["Delete", () => ask("delete")]);
    else items.push(["Hide", () => change({ hidden: "hid" })]);
  }
  if (!mine && p.from !== "site") items.push(["Report", () => ask("report")]);

  // the one it has now might not be yours anymore
  const some = p.team ? theirs ?? [] : programs, choices = p.program && !some.some(o => o.url === p.program!.url) ? [p.program, ...some] : some;
  const program = editing ? choices.find(o => o.url === picked) : p.program;
  const known = p.from || mine || !user ? "" : status(bond);
  return (
    <article ref={box} id={"post-" + p.id} className={"comment post" + (target ? " is-target" : "")} aria-label={"Post by " + shown}>
      {p.from ? <SiteAvatar /> : <Avatar name={shown} img={p.img} who={p.by} />}
      <div className="comment-body">
        <div className="comment-top">
          {p.from && <><b className="cut">{site}</b><span className="quiet">by</span></>}
          {p.team && <><a className="cut" href={"/team/" + encodeURIComponent(p.team)}>{p.team}</a><span className="quiet">by</span></>}
          <PersonLink name={p.by} nick={p.byNick} effect={p.byEffect} className="cut" />
          <span className="quiet">
            <When at={p.at} />
            {p.edited && <span title={p.edited.toLocaleString()}> (edited)</span>}
            {known && " · " + known}
            {p.muted && " · Muted"}
          </span>
          {p.from && <span className="badge">official</span>}
          <button className="btn btn-icon" aria-label={"Options for this post by " + shown} aria-haspopup="menu" onClick={e => openMenu(e.currentTarget, items)}><Icon svg={icons.dots} /></button>
        </div>
        {program && <Thumb {...program} />}
        {editing && choices.length > 0 && <PickProgram key={`${!!theirs}`} programs={choices} program={program} onPick={setPicked} />}
        {editing
          ? <CommentBox label="Edit your post" button="Save" start={p.text} onCancel={stop} onSend={async text => {
              const same = program?.url === p.program?.url;
              const problem = text === p.text && same ? "" : await change({ text, edited: new Date(), ...!same && { program } });
              if (!problem) stop();
              return problem;
            }} />
          : <Text text={p.text} />}
        <div className="comment-do">
          <Votes on={p} off={!user || mine} onVote={vote => change({ vote })} />
          <button className="btn" aria-expanded={open} onClick={toggle}>
            <span><Icon svg={icons.comment} />{count ? `${count} ${count === 1 ? "comment" : "comments"}` : "Comment"}</span>
          </button>
        </div>
        {opened.current && (
          <div className="thread" hidden={!open}>
            {comments && <Discussion user={user} nick={nick} img={img} owner={p.by} ownerIs="author" developers={[]} start={comments} onCount={setCount} saveTo={saveTo} />}
          </div>
        )}
      </div>
    </article>
  );
}

export const openNews = (box: HTMLElement, props: Props) => mount(box, <News {...props} />);
