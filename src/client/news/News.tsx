// The News page: posts and activity, mostly from people you follow
import { useEffect, useReducer, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { api } from "../account/account.ts";
import { ago } from "../ago.ts";
import { Avatar, PersonLink, Picture, type CardInfo } from "../Card.tsx";
import { CommentBox } from "../comments/CommentBox.tsx";
import { Discussion, loadComments, tell, type Comment } from "../comments/Discussion.tsx";
import { Ask, Text, Votes } from "../comments/parts.tsx";
import { Icon } from "../editor/Icon.tsx";
import * as icons from "../icons.ts";
import { Menu, type Item as MenuItem } from "../Menu.tsx";
import { best, followItems, status, strangers, type Bond } from "../people/bond.ts";
import { feed, type Item } from "./feed.ts";
import { PickProgram, PostForm } from "./PostForm.tsx";
import { mount } from "../mount.ts";
import { again } from "../visit.ts";

export type Post = Item & {
  id: string;
  text: string;
  team?: string;
  img?: string;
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
type Props = { user?: string; nick?: string; img?: string; bonds: Record<string, Bond>; programs: CardInfo[]; start: Post[]; teams?: string[]; plain?: boolean; saves?: boolean; follow?: (name: string, b: Bond) => Promise<string> };
type Change = (id: string, to: Partial<Post>) => Promise<string>;

const step = 15;
const sorts = ["Recent", "Trending"] as const;

export async function loadPosts({ team = "", by = "", sort = "" } = {}): Promise<{ posts: Post[]; error: string }> {
  const [, kind, id] = /^#(post|comment)-(\d+)$/.exec(location.hash) ?? [];
  const { data, error } = await api(`/posts?${new URLSearchParams({ team, by, sort })}${kind ? `&${kind}=${id}` : ""}`);
  return { error, posts: error ? [] : data.map((p: any) => ({
    id: String(p.id), by: p.by, byNick: p.byNick, img: p.img, at: new Date(p.created), edited: p.edited ? new Date(p.edited) : undefined, text: p.text, team: p.team ?? undefined, toYou: !!p.yourTeam,
    up: p.up, down: p.down, bond: { you: p.you, them: p.them }, vote: p.vote ?? undefined, muted: !!p.muted, count: p.count, from: p.fromSite ? "site" : undefined, linked: p.linked ? location.hash : undefined,
    program: p.program ? { id: p.program, name: p.programName, by: p.programBy, byNick: p.programNick, img: p.programImg, type: p.programType, url: "/program/" + p.program } : undefined,
  })) };
}

// Without saves it only changes this page. Plain is just the posts, in the order they come
export function News({ user, nick, img, bonds: old, programs, start, teams = [], plain, saves, follow }: Props) {
  const [bonds, setBonds] = useState(old);
  const [sort, setSort] = useState<typeof sorts[number]>("Recent");
  const sorted = (posts: Post[], by: typeof sort) => {
    if (by === "Recent") return posts.toSorted((a, b) => +b.at - +a.at);
    const following = Object.keys(bonds).filter(n => bonds[n]!.you);
    return feed(posts, following, user, following.filter(n => best(bonds[n]!)));
  };
  // only sorted when you pick one, so posts don't jump around when you follow someone
  const [all, setAll] = useState(() => plain ? start : sorted(start, sort));
  const [max, setMax] = useState(step);
  const [writing, setWriting] = useState(false);
  const [asking, setAsking] = useState<{ what: "delete" | "report"; post: Post }>();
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
    const { error } = await save("/" + id, "vote" in to ? { vote: to.vote ?? 0 } : "hidden" in to ? { hidden: !!to.hidden } : "text" in to ? { text: to.text, program: to.program?.id ?? null } : to, "PATCH");
    if (error) set(id, Object.fromEntries(Object.keys(to).map(k => [k, before[k as keyof Post]])));
    return error;
  };
  const send = async (text: string, program?: CardInfo, team?: string) => {
    const { data, error } = await save("", { text, program: program?.id, team }, "POST");
    if (error) return error;
    setAll(old => [{ id: String(data.id ?? crypto.randomUUID()), by: user!, byNick: nick, img, at: new Date(data.created ?? Date.now()), text, program, team, up: 0, down: 0, count: 0, comments: saves ? undefined : [] }, ...old]);
    return "";
  };
  const remove = async (p: Post) => {
    const { error } = await save("/" + p.id, {}, "DELETE");
    if (error) tell(error);
    else setAll(old => old.filter(o => o.id !== p.id));
  };
  const report = async (p: Post, reason: string, details: string) => {
    const { error } = await save(`/${p.id}/report`, { reason, details }, "POST");
    if (error) tell(error);
    else set(p.id, { hidden: "reported" });
  };

  const picker = all.length > 1 && (
    <div className="tabs">
      {sorts.map(s => (
        <button key={s} type="button" className={"btn" + (s === sort ? " is-selected" : "")} aria-pressed={s === sort} onClick={() => { setSort(s); setAll(old => sorted(old, s)); }}><span>{s}</span></button>
      ))}
    </div>
  );

  return (
    <div className="discussion feed">
      {!plain && createPortal(<div className="feed-do">
        {picker}
        {user && <button className="btn btn-main" aria-haspopup="dialog" onClick={() => setWriting(true)}><span><Icon svg={icons.plus} />New post</span></button>}
      </div>, document.querySelector(".page-top")!)}
      {!plain && !user && <div className="box-row"><p><a href="/account">Sign in</a> or <a href="/account/sign-up">sign up</a> to post.</p></div>}
      {!all.length && <p className="quiet">No posts yet.</p>}

      {all.slice(0, max).map(p => p.did
        ? <Activity key={p.id} {...p} gone={() => setAll(old => old.filter(o => o.id !== p.id))} />
        : <One key={p.id} post={p} hash={hash} user={user} nick={nick} img={img} programs={programs} saves={saves} bond={bonds[p.by] ?? strangers} change={to => change(p.id, to)} setBond={async b => {
            const before = bonds[p.by] ?? strangers;
            setBonds(all => ({ ...all, [p.by]: b }));
            const error = await follow?.(p.by, b);
            if (error) { setBonds(all => ({ ...all, [p.by]: before })); tell(error); }
          }} ask={what => setAsking({ what, post: p })} />)}
      {all.length > max && <button className="btn btn-second show-more" onClick={() => setMax(max + step)}><span>Show more</span></button>}

      {writing && <PostForm user={user!} nick={nick} programs={programs} teams={teams} onSend={send} onClose={() => setWriting(false)} />}
      {asking && (
        <Ask
          what={asking.what} thing="post" by={asking.post.byNick || asking.post.by} onClose={() => setAsking(undefined)}
          onDelete={() => remove(asking.post)} onReport={(reason, details) => report(asking.post, reason, details)}
        />
      )}
    </div>
  );
}

const isAt = (p: Post, hash: string) => hash === "#post-" + p.id || hash !== "" && p.linked === hash || !!p.comments?.some(c => hash === "#comment-" + c.id);

/** The whole thumbnail, whatever shape it is. It opens the program */
const Thumb = ({ name, by, byNick, img, type, url }: CardInfo) => (
  <a className="post-pic" href={url} target="_blank" title={`${name} by ${byNick || by}`} aria-label={name}><Picture img={img} type={type} kind="post-thumb" /></a>
);

const When = ({ at }: { at: Date }) => <time dateTime={at.toISOString()} title={at.toLocaleString()}>{ago(at)}</time>;

const Activity = ({ by, byNick, did, program, where, text, at, answer, owning, gone }: Post & { gone: () => void }) => (
  <div className="comment activity">
    <Avatar name={byNick || by} who={by} />
    <div className="comment-body">
      <PersonLink name={by} nick={byNick} /> {did} {where && <a className="where" href={where.url}>{where.name}</a>}{program && <a href={program.url}><Picture img={program.img} type={program.type} kind="tiny-thumb" />{program.name}</a>} <span className="quiet"><When at={at} /></span>
      {text && <Text text={text} />}
      {answer && <Answer answer={answer} owning={owning} gone={gone} />}
    </div>
  </div>
);

function Answer({ answer, owning, gone }: { answer: NonNullable<Post["answer"]>; owning?: boolean; gone: () => void }) {
  const [busy, setBusy] = useState<boolean>();
  const [said, setSaid] = useState("");
  const send = async (yes: boolean) => {
    setBusy(yes);
    const error = await answer(yes);
    if (error || yes) setSaid(error || (owning ? "You're the owner" : "Joined"));
    else gone();
  };
  if (said) return <p className="quiet" role="status">{said}</p>;
  const loading = (yes: boolean) => busy === yes ? " is-loading" : "";
  return (
    <div className="program-do">
      <button className={"btn btn-main can-load" + loading(true)} disabled={busy !== undefined} onClick={() => send(true)}><span>{owning ? "Accept" : "Join"}</span></button>
      <button className={"btn btn-second can-load" + loading(false)} disabled={busy !== undefined} onClick={() => send(false)}><span>Decline</span></button>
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
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState("");
  const [menu, setMenu] = useState<{ x: number; y: number }>();
  const opened = useRef(open); // comments load the first time, then stay so nothing you wrote is lost
  opened.current ||= open;
  const box = useRef<HTMLElement>(null);
  const busy = useRef(false);
  const change = async (to: Partial<Post>) => {
    if (busy.current) return "";
    busy.current = true;
    const problem = await send(to);
    busy.current = false;
    if (problem && to.text === undefined) tell(problem); // the box shows its own
    return problem;
  };
  const saveTo = saves ? `/posts/${p.id}/comments` : undefined;
  const target = hash === "#post-" + p.id;
  const mine = p.by === user, shown = p.byNick || p.by;
  const inside = () => isAt(p, hash) || /^#comment-\d+$/.test(hash) && !!box.current?.querySelector(hash);

  useEffect(() => {
    if (target) box.current?.scrollIntoView({ block: "center" });
    else if (inside()) setOpen(true); // Discussion scrolls to the comment itself
  }, [hash]);

  useEffect(() => {
    if (!open || comments || !saveTo) return;
    setError("");
    void loadComments(saveTo).then(got => got.error ? setError(got.error) : setComments(got.comments));
  }, [open]);

  if (p.hidden) return (
    <article className="comment">
      <p className="quiet">{p.hidden === "hid" ? "You hid this post." : "You reported this post."} <button className="link" onClick={() => change({ hidden: undefined })}>Show it</button></p>
    </article>
  );

  const toggle = () => {
    setOpen(!open);
    if (!open || !inside()) return;
    history.replaceState(null, "", location.pathname + location.search); // so the same link works again
    dispatchEvent(new HashChangeEvent("hashchange"));
  };
  const showMenu = (e: MouseEvent) => {
    const at = e.currentTarget.getBoundingClientRect();
    setMenu({ x: at.right - 170, y: at.bottom + 4 });
  };
  const items: MenuItem[] = [["Copy link", () => navigator.clipboard.writeText(location.origin + "/#post-" + p.id)]];
  if (user) {
    if (!mine && p.from !== "site") items.push(...followItems(bond, setBond));
    items.push([p.muted ? "Unmute post" : "Mute post", () => change({ muted: !p.muted })]);
    if (mine) items.push(["Edit", () => { setPicked(p.program?.url ?? ""); setEditing(true); }], ["Delete", () => ask("delete")]);
    else items.push(["Hide", () => change({ hidden: "hid" })]);
  }
  if (!mine && p.from !== "site") items.push(["Report", () => ask("report")]);

  // the one it has now might not be yours anymore
  const choices = p.program && !programs.some(o => o.url === p.program!.url) ? [p.program, ...programs] : programs;
  const program = editing ? choices.find(o => o.url === picked) : p.program;
  const known = p.from || mine || !user ? "" : status(bond);
  return (
    <article ref={box} id={"post-" + p.id} className={"comment post" + (target ? " is-target" : "")} aria-label={"Post by " + shown}>
      <Avatar name={shown} img={p.img} who={p.by} />
      <div className="comment-body">
        <div className="comment-top">
          {p.team && <><a className="cut" href={"/team/" + encodeURIComponent(p.team)}>{p.team}</a><span className="quiet">by</span></>}
          <PersonLink name={p.by} nick={p.byNick} className="cut" />
          <span className="quiet">
            <When at={p.at} />
            {p.edited && <span title={p.edited.toLocaleString()}> (edited)</span>}
            {known && " · " + known}
            {p.muted && " · Muted"}
          </span>
          {p.from && <span className="badge">official</span>}
          <button className="btn btn-icon" aria-label={"Options for this post by " + shown} aria-haspopup="menu" onClick={showMenu}><Icon svg={icons.dots} /></button>
        </div>
        {editing && choices.length > 0 && <div className="post-picks"><PickProgram programs={choices} url={picked} onPick={setPicked} /></div>}
        {program && <Thumb {...program} />}
        {editing
          ? <CommentBox label="Edit your post" button="Save" start={p.text} onCancel={() => setEditing(false)} onSend={async text => {
              const problem = text === p.text && program?.url === p.program?.url ? "" : await change({ text, program, edited: new Date() });
              if (!problem) setEditing(false);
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
            {error && <p className="quiet">{error}</p>}
            {comments && <Discussion user={user} nick={nick} img={img} owner={p.by} ownerIs="author" developers={[]} start={comments} onCount={setCount} saveTo={saveTo} />}
          </div>
        )}
      </div>
      {menu && <Menu {...menu} items={items} onClose={() => setMenu(undefined)} />}
    </article>
  );
}

export const openNews = (box: HTMLElement, props: Props) => mount(box, <News {...props} />);
