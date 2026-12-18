// The Discussion screen: comments, and one level of replies under each
import { useEffect, useReducer, useRef, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { api } from "../account/account.ts";
import { ago } from "../ago.ts";
import { Avatar, PersonLink } from "../Card.tsx";
import { Icon } from "../editor/Icon.tsx";
import * as icons from "../icons.ts";
import { Menu, type Item } from "../Menu.tsx";
import { tell } from "../tell.ts";
import { CommentBox } from "./CommentBox.tsx";
import { Ask, Text, VoteBar, Votes } from "./parts.tsx";
import { voteBar } from "./settings.ts";
import { score, type Scored } from "./score.ts";
import { mount } from "../mount.ts";
import { again } from "../visit.ts";

export type Comment = Scored & {
  id: string;
  parent?: string;
  by: string;
  byNick?: string;
  img?: string;
  at: Date;
  text: string;
  edited?: Date;
  pinned?: boolean;
  locked?: boolean;
  muted?: boolean;
  deleted?: boolean;
  reported?: boolean;
  blocked?: boolean;
  developer?: boolean;
  team?: boolean;
};
type Props = { user?: string; nick?: string; owner: string; developers: string[]; start: Comment[]; ownerIs?: string; onCount?: (n: number) => void; saveTo?: string; img?: string };
type Change = (id: string, to: Partial<Comment>) => Promise<string>;

export async function loadComments(from: string): Promise<{ comments: Comment[]; error: string }> {
  const { data, error } = await api(from);
  return { error, comments: error ? [] : data.map((c: any) => ({
    ...c, id: String(c.id), parent: c.parent ? String(c.parent) : undefined, by: c.by ?? "", at: new Date(c.created),
    edited: c.edited ? new Date(c.edited) : undefined, vote: c.vote ?? undefined,
    pinned: !!c.pinned, locked: !!c.locked, muted: !!c.muted, deleted: !!c.deleted, reported: !!c.reported, blocked: !!c.blocked, developer: !!c.developer, team: !!c.team,
  })) };
}

// Without saveTo it only changes this page
// TODO: new comments need a Durable Object to show up live
export function Discussion({ user, nick, owner, developers, start, ownerIs = "owner", onCount, saveTo, img }: Props) {
  const [all, setAll] = useState(start);
  const [sort, setSort] = useState<"Recent" | "Top">("Recent");
  const [target, setTarget] = useState("");
  const [asking, setAsking] = useState<{ what: "delete" | "report"; comment: Comment }>();
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const now = useRef(all);
  now.current = all;

  useEffect(() => {
    const timer = setInterval(tick, 60000);
    const look = (e?: Event) => {
      const id = location.hash.startsWith("#comment-") ? location.hash.slice(9) : "";
      if (e && id && saveTo?.startsWith("/programs/") && !now.current.some(c => c.id === id)) return again(); // it isn't loaded yet. News does this itself
      setTarget(id);
    };
    look();
    addEventListener("hashchange", look);
    return () => { clearInterval(timer); removeEventListener("hashchange", look); };
  }, []);

  useEffect(() => { onCount?.(all.filter(c => !c.deleted).length); }, [all]);

  const send = async (path: string, body: object, method: string) => saveTo ? api(saveTo + path, body, method) : { data: {} as any, error: "" };
  const set = (id: string, to: Partial<Comment>) => setAll(old => old.map(c => c.id === id ? { ...c, ...to } : c));
  const change: Change = async (id, to) => {
    const before = all.find(c => c.id === id)!;
    set(id, to);
    const { error } = await send("/" + id, "vote" in to ? { vote: to.vote ?? 0 } : to, "PATCH");
    if (error) set(id, Object.fromEntries(Object.keys(to).map(k => [k, before[k as keyof Comment]])));
    return error;
  };
  const post = async (text: string, parent?: string) => {
    const { data, error } = await send("", { text, parent }, "POST");
    if (error) return error;
    setAll(old => [...old, { id: String(data.id ?? crypto.randomUUID()), parent, by: user!, byNick: nick, img, at: new Date(data.created ?? Date.now()), text, up: 0, down: 0, developer: !!data.developer, team: !!data.team }]);
    if (!parent) setSort("Recent");
    return "";
  };
  const repliesTo = (id: string) => all.filter(c => c.parent === id).sort((a, b) => +a.at - +b.at);
  const remove = async (c: Comment) => {
    const { error } = await send("/" + c.id, {}, "DELETE");
    if (error) return void tell(error);
    // a comment with replies leaves a gap, so the thread still makes sense
    if (repliesTo(c.id).length) set(c.id, { deleted: true, text: "", pinned: false });
    else setAll(old => old.filter(x => x.id !== c.id));
  };

  const report = async (c: Comment, reason: string, details: string) => {
    const { error } = await send(`/${c.id}/report`, { reason, details }, "POST");
    if (error) tell(error);
    else set(c.id, { reported: true });
  };

  const top = all.filter(c => !c.parent && (!c.deleted || repliesTo(c.id).length)).sort((a, b) =>
    +!!b.pinned - +!!a.pinned || (sort === "Top" ? score(b) - score(a) : 0) || +b.at - +a.at);
  const shared = { user, owner, ownerIs, developers, target, post, change, unhide: (id: string) => set(id, { reported: false, blocked: false }), ask: setAsking };

  const sorts = top.length > 1 && (
    <div className="tabs">
      {(["Recent", "Top"] as const).map(s => (
        <button key={s} type="button" className={"btn" + (s === sort ? " is-selected" : "")} aria-pressed={s === sort} onClick={() => setSort(s)}><span>{s}</span></button>
      ))}
    </div>
  );

  return (
    <div className="discussion">
      {user
        ? <CommentBox label="Write a comment" button="Comment" side={sorts} onSend={text => post(text)} />
        : <div className="box-row"><p><a href="/account">Sign in</a> or <a href="/account?up">sign up</a> to comment.</p>{sorts}</div>}

      {!top.length && <p className="quiet">No comments yet.</p>}
      {top.map(c => <One key={c.id} comment={c} replies={repliesTo(c.id)} {...shared} />)}

      {asking && (
        <Ask
          what={asking.what} thing="comment" by={asking.comment.byNick || asking.comment.by} onClose={() => setAsking(undefined)}
          onDelete={() => remove(asking.comment)} onReport={(reason, details) => report(asking.comment, reason, details)}
        />
      )}
    </div>
  );
}

export { tell };

type OneProps = {
  comment: Comment;
  replies?: Comment[];
  user?: string;
  owner: string;
  ownerIs: string;
  developers: string[];
  target: string;
  post: (text: string, parent?: string) => Promise<string>;
  change: Change;
  unhide: (id: string) => void;
  ask: (what: { what: "delete" | "report"; comment: Comment }) => void;
  thread?: Comment;
};

function One({ comment: c, thread = c, replies = [], ...shared }: OneProps) {
  const { user, owner, ownerIs, developers, target, post, unhide, ask } = shared;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number }>();
  const box = useRef<HTMLElement>(null);
  const busy = useRef(false);
  const change: Change = async (id, to) => {
    if (busy.current) return "";
    busy.current = true;
    const error = await shared.change(id, to);
    busy.current = false;
    if (error && to.text === undefined) tell(error); // the box shows its own
    return error;
  };
  const mine = c.by === user, shown = c.byNick || c.by;
  const develops = !!user && developers.includes(user);
  const canReply = thread.locked ? develops : !!user;

  useEffect(() => {
    if (replies.some(r => r.id === target)) setOpen(true);
    if (c.id === target) box.current!.scrollIntoView({ block: "center" });
  }, [target]);

  const opened = useRef(false); // hiding the replies keeps what you were writing
  opened.current ||= open;
  const reply = () => {
    flushSync(() => setOpen(true));
    box.current!.querySelector<HTMLElement>(".thread > .comment-box textarea")!.focus();
  };
  const showMenu = (e: MouseEvent) => {
    const at = e.currentTarget.getBoundingClientRect();
    setMenu({ x: at.right - 170, y: at.bottom + 4 });
  };
  const items: Item[] = [
    ["Copy link", () => navigator.clipboard.writeText(location.href.split("#")[0] + "#comment-" + c.id)],
    ...(user ? [[thread.muted ? "Unmute thread" : "Mute thread", () => change(thread.id, { muted: !thread.muted })]] satisfies Item[] : []),
    ...(develops && !c.parent ? [[c.locked ? "Let everyone reply" : "Developers only", () => change(c.id, { locked: !c.locked })]] satisfies Item[] : []),
    ...(user === owner && !c.parent ? [[c.pinned ? "Unpin" : "Pin", () => change(c.id, { pinned: !c.pinned })]] satisfies Item[] : []),
    ...(mine
      ? [["Edit", () => setEditing(true)], ["Delete", () => ask({ what: "delete", comment: c })]] satisfies Item[]
      : [["Report", () => ask({ what: "report", comment: c })]] satisfies Item[]),
  ];

  const hidden = c.deleted ? "This comment was deleted." : c.blocked ? "You blocked this person." : c.reported ? "You reported this comment." : "";
  return (
    <article ref={box} className={"comment" + (c.id === target ? " is-target" : "")} id={"comment-" + c.id} aria-label={hidden || "Comment by " + shown}>
      <Avatar name={hidden ? "" : shown} img={hidden ? "" : c.img} who={hidden ? undefined : c.by} />
      <div className="comment-body">
        {hidden ? (
          <p className="quiet">{hidden} {(c.reported || c.blocked) && <button className="link" onClick={() => unhide(c.id)}>Show it</button>}</p>
        ) : <>
          <div className="comment-top">
            <PersonLink name={c.by} nick={c.byNick} className="cut" />
            <span className="quiet">
              <time dateTime={c.at.toISOString()} title={c.at.toLocaleString()}>{ago(c.at)}</time>
              {c.edited && <span title={c.edited.toLocaleString()}> (edited)</span>}
              {c.pinned && " · Pinned"}
              {c.locked && " · Developers only"}
              {c.muted && " · Muted"}
            </span>
            {c.by === owner ? <span className="badge">{ownerIs}</span> : c.developer && <span className="badge">dev</span>}
            {c.team && <span className="badge">team</span>}
            <button className="btn btn-icon" aria-label={"Options for this comment by " + shown} aria-haspopup="menu" onClick={showMenu}><Icon svg={icons.dots} /></button>
          </div>
          {editing
            ? <CommentBox label="Edit your comment" button="Save" start={c.text} onCancel={() => setEditing(false)} onSend={async text => {
                const error = text === c.text ? "" : await change(c.id, { text, edited: new Date() });
                if (!error) setEditing(false);
                return error;
              }} />
            : <Text text={c.text} />}
        </>}

        <div className="comment-do">
          {/* only the main comment of a thread can be voted on */}
          {!hidden && !c.parent && (voteBar === "off"
            ? <Votes on={c} off={!user || mine} onVote={vote => change(c.id, { vote })} />
            : <VoteBar on={c} off={!user || mine} how={voteBar} onVote={vote => change(c.id, { vote })} />)}
          {!hidden && canReply && !c.parent && <button className="btn" onClick={reply}><span><Icon svg={icons.reply} />Reply</span></button>}
          {replies.length > 0 && (
            <button className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>
              <span><Icon svg={icons.comment} />{open ? "Hide" : "Show"} {replies.length} {replies.length === 1 ? "reply" : "replies"}</span>
            </button>
          )}
        </div>

        {(open || opened.current && replies.length > 0) && (
          <div className="thread" hidden={!open}>
            {replies.map(r => <One key={r.id} comment={r} thread={c} {...shared} />)}
            {canReply && (
              <CommentBox label={"Reply to " + (hidden ? "this thread" : shown)} button="Reply" onCancel={replies.length ? undefined : () => setOpen(false)} onSend={text => post(text, c.id)} />
            )}
          </div>
        )}
      </div>
      {menu && <Menu {...menu} items={items} onClose={() => setMenu(undefined)} />}
    </article>
  );
}

export const openDiscussion = (box: HTMLElement, props: Props) => mount(box, <Discussion {...props} />);
