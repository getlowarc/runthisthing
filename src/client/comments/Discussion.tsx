// The Discussion screen, also under lessons and posts: comments, and one level of replies under each
import { useEffect, useReducer, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { api } from "../account/account.ts";
import { ago } from "../ago.ts";
import { Avatar, PersonLink, Picks } from "../Card.tsx";
import { Icon } from "../editor/Icon.tsx";
import * as icons from "../icons.ts";
import { listen } from "../live.ts";
import { openMenu, type Item } from "../menu.ts";
import { talksAt } from "../page.ts";
import { askReport, sure } from "../popup.ts";
import { copyLink, tell } from "../tell.ts";
import { CommentBox } from "./CommentBox.tsx";
import { stopEditing, Text, VoteBar, Votes } from "./parts.tsx";
import { voteBar } from "./settings.ts";
import { inOrder, mixIn, sorts, type Scored } from "./score.ts";
import { mount } from "../mount.ts";
import { again } from "../visit.ts";

export type Comment = Scored & {
  id: string;
  parent?: string;
  by: string;
  byNick?: string;
  byEffect?: string;
  img?: string;
  at: Date;
  text: string;
  edited?: Date;
  pinned?: boolean;
  locked?: boolean;
  muted?: boolean;
  help?: boolean;
  answer?: string | null; // the reply that answered it
  deleted?: boolean;
  reported?: boolean;
  blocked?: boolean;
  developer?: boolean;
  team?: boolean;
  fresh?: boolean; // came in while you were here
};
type Props = { user?: string; nick?: string; owner: string; developers: string[]; start: Comment[]; ownerIs?: string; canPin?: boolean; canAsk?: boolean; onCount?: (n: number) => void; saveTo?: string; img?: string };
type Change = (id: string, to: Partial<Comment>) => Promise<string>;

export async function loadComments(from: string): Promise<{ comments: Comment[]; error: string }> {
  const { data, error } = await api(from);
  return { error, comments: error ? [] : data.map((c: any) => ({
    ...c, id: String(c.id), parent: c.parent ? String(c.parent) : undefined, by: c.by ?? "", at: new Date(c.created),
    edited: c.edited ? new Date(c.edited) : undefined, vote: c.vote ?? undefined,
    pinned: !!c.pinned, locked: !!c.locked, muted: !!c.muted, help: !!c.help, answer: c.answer ? String(c.answer) : null, deleted: !!c.deleted, reported: !!c.reported, blocked: !!c.blocked, developer: !!c.developer, team: !!c.team,
  })) };
}

// Without saveTo it only changes this page
export function Discussion({ user, nick, owner, developers, start, ownerIs = "owner", canPin = !!user && user === owner, canAsk, onCount, saveTo, img }: Props) {
  const [all, setAll] = useState(start);
  const [sort, setSort] = useState(sorts[0]!);
  const [target, setTarget] = useState("");
  const [help, setHelp] = useState(false);
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const now = useRef(all);
  now.current = all;

  useEffect(() => {
    const timer = setInterval(tick, 60000);
    const look = (e?: Event) => {
      const id = location.hash.startsWith("#comment-") ? location.hash.slice(9) : "";
      if (e && id && saveTo && !saveTo.startsWith("/posts/") && !now.current.some(c => c.id === id)) return again(); // it isn't loaded yet. News does this itself
      setTarget(id);
    };
    look();
    addEventListener("hashchange", look);
    return () => { clearInterval(timer); removeEventListener("hashchange", look); };
  }, []);

  useEffect(() => { onCount?.(all.filter(c => !c.deleted).length); }, [all]);

  const sent = useRef(0); // goes up when you send something and again when it's done
  const send = async (path: string, body: object, method: string) => {
    if (!saveTo) return { data: {} as any, error: "" };
    sent.current++;
    const got = await api(saveTo + path, body, method);
    sent.current++;
    return got;
  };
  useEffect(() => {
    if (!saveTo) return;
    let gone = false;
    const writing = (id: string) => [...document.querySelectorAll<HTMLTextAreaElement>(`#comment-${CSS.escape(id)} textarea`)].some(t => t.value.trim());
    const live = listen(saveTo, async () => {
      let before: number, got: Awaited<ReturnType<typeof loadComments>>;
      do { before = sent.current; got = await loadComments(saveTo); } while (before !== sent.current); // or it could undo what you just did
      if (!gone && !got.error) setAll(old => mixIn(old, got.comments, writing));
    });
    return () => { gone = true; live.stop(); };
  }, []);
  const set = (id: string, to: Partial<Comment>) => setAll(old => old.map(c => c.id === id ? { ...c, ...to } : c));
  const change: Change = async (id, to) => {
    const before = all.find(c => c.id === id)!;
    set(id, to);
    const { data, error } = await send("/" + id, "vote" in to ? { vote: to.vote ?? 0 } : to, "PATCH");
    if (error) set(id, Object.fromEntries(Object.keys(to).map(k => [k, before[k as keyof Comment]])));
    else if (data?.text) set(id, { text: data.text }); // what the word filter left
    return error;
  };
  const post = async (text: string, parent?: string) => {
    const asks = help && !parent, { data, error } = await send("", { text, parent, help: asks }, "POST");
    if (error) return error;
    if (asks) setHelp(false);
    setAll(old => [...old, { id: String(data.id ?? crypto.randomUUID()), parent, by: user!, byNick: nick, byEffect: data.byEffect, img, at: new Date(data.created ?? Date.now()), text: data.text ?? text, up: 0, down: 0, help: asks, developer: !!data.developer, team: !!data.team }]);
    if (!parent) setSort("Recent");
    return "";
  };
  const repliesTo = (id: string) => { const answer = all.find(c => c.id === id)?.answer; return all.filter(c => c.parent === id).sort((a, b) => +(b.id === answer) - +(a.id === answer) || +a.at - +b.at); };
  const remove = async (c: Comment) => {
    const { error } = await send("/" + c.id, {}, "DELETE");
    if (error) return error;
    // a comment with replies leaves a gap, so the thread still makes sense
    if (repliesTo(c.id).length) set(c.id, { deleted: true, text: "", pinned: false });
    else setAll(old => old.filter(x => x.id !== c.id));
  };

  const report = async (c: Comment, reason: string, details: string) => {
    const { error } = await send(`/${c.id}/report`, { reason, details }, "POST");
    if (!error) set(c.id, { reported: true });
    return error;
  };
  const ask = async (what: "delete" | "report", c: Comment) => {
    if (what === "report") await askReport("comment", c.byNick || c.by, (reason, details) => report(c, reason, details));
    else if (await sure("Delete this comment? You can't undo this.", "Delete", { save: () => remove(c) })) document.querySelector<HTMLElement>(`#comment-${CSS.escape(c.id)} > .comment-body > .comment-do .btn`)?.focus();
  };

  const top = inOrder(all.filter(c => !c.parent && (!c.deleted || repliesTo(c.id).length)), sort);
  const shared = { user, owner, ownerIs, canPin, developers, target, post, change, unhide: (id: string) => set(id, { reported: false, blocked: false }), ask };

  const picks = top.length > 1 && <Picks label="Sort" words={sorts} now={sort} onPick={setSort} />;

  return (
    <div className="discussion">
      {user && talksAt() ? <div className="box-row"><p>You can comment after {talksAt()}.</p>{picks}</div>
        : user ? <CommentBox label="Write a comment" button="Comment" side={picks} tools={canAsk && <label><input type="checkbox" checked={help} onChange={e => setHelp(e.target.checked)} /> Ask for help</label>} onSend={text => post(text)} />
        : <div className="box-row"><p><a href="/account">Sign in</a> or <a href="/account?up">sign up</a> to comment.</p>{picks}</div>}

      {!top.length && <p className="none">No comments yet.</p>}
      {top.map(c => <One key={c.id} comment={c} replies={repliesTo(c.id)} {...shared} />)}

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
  canPin: boolean;
  developers: string[];
  target: string;
  post: (text: string, parent?: string) => Promise<string>;
  change: Change;
  unhide: (id: string) => void;
  ask: (what: "delete" | "report", c: Comment) => void;
  thread?: Comment;
};

function One({ comment: c, thread = c, replies = [], ...shared }: OneProps) {
  const { user, owner, ownerIs, canPin, developers, target, post, unhide, ask } = shared;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const box = useRef<HTMLElement>(null);
  const busy = useRef(false);
  const change: Change = async (id, to) => {
    if (busy.current) return to.text === undefined ? "" : "That was too fast. Wait a second, then try again.";
    busy.current = true;
    const error = await shared.change(id, to);
    busy.current = false;
    if (error && to.text === undefined) tell(error); // the box shows its own
    return error;
  };
  const mine = c.by === user, shown = c.byNick || c.by;
  const stop = () => stopEditing(box.current, () => setEditing(false));
  const develops = !!user && developers.includes(user);
  const canReply = !talksAt() && (thread.locked ? develops : !!user);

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
  const items: Item[] = [
    ["Copy Link", () => copyLink(location.href.split("#")[0] + "#comment-" + c.id)],
    ...(user ? [[thread.muted ? "Unmute Thread" : "Mute Thread", () => change(thread.id, { muted: !thread.muted })]] satisfies Item[] : []),
    ...(develops && !c.parent ? [[c.locked ? "Let Everyone Reply" : "Collaborators Only", () => change(c.id, { locked: !c.locked })]] satisfies Item[] : []),
    ...(thread.help && thread.by === user && c.parent ? [[thread.answer === c.id ? "Unmark as Answer" : "Mark as Answer", () => change(thread.id, { answer: thread.answer === c.id ? null : c.id })]] satisfies Item[] : []),
    ...(canPin && !c.parent ? [[c.pinned ? "Unpin" : "Pin", () => change(c.id, { pinned: !c.pinned })]] satisfies Item[] : []),
    ...(mine
      ? [["Edit", () => setEditing(true)], ["Delete", () => ask("delete", c)]] satisfies Item[]
      : [["Report", () => ask("report", c)]] satisfies Item[]),
  ];

  const hidden = c.deleted ? "This comment was deleted." : c.blocked ? "You blocked this person." : c.reported ? "You reported this comment." : "";
  return (
    <article ref={box} className={"comment" + (c.id === target ? " is-target" : "") + (c.fresh ? " is-fresh" : "")} id={"comment-" + c.id} aria-label={hidden || "Comment by " + shown}>
      <Avatar name={hidden ? "" : shown} img={hidden ? "" : c.img} who={hidden ? undefined : c.by} />
      <div className="comment-body">
        {hidden ? (
          <p className="quiet">{hidden} {(c.reported || c.blocked) && <button className="link" onClick={() => unhide(c.id)}>Show It</button>}</p>
        ) : <>
          <div className="comment-top">
            <PersonLink name={c.by} nick={c.byNick} effect={c.byEffect} className="cut" />
            <span className="quiet">
              <time dateTime={c.at.toISOString()} title={c.at.toLocaleString()}>{ago(c.at)}</time>
              {c.edited && <span title={c.edited.toLocaleString()}> (edited)</span>}
              {c.pinned && " · Pinned"}
              {c.locked && " · Collaborators only"}
              {c.muted && " · Muted"}
            </span>
            {c.by === owner ? <span className="badge">{ownerIs}</span> : c.developer && <span className="badge">collab</span>}
            {c.team && <span className="badge">team</span>}
            {c.help && <span className="badge">{replies.some(r => r.id === c.answer && !r.deleted) ? "solved" : "help"}</span>}
            {c.parent && thread.answer === c.id && <span className="badge">answer</span>}
            <button className="btn btn-icon" aria-label={"Options for this comment by " + shown} aria-haspopup="menu" onClick={e => openMenu(e.currentTarget, items)}><Icon svg={icons.dots} /></button>
          </div>
          {editing
            ? <CommentBox label="Edit your comment" button="Save" start={c.text} onCancel={stop} onSend={async text => {
                const error = text === c.text ? "" : await change(c.id, { text, edited: new Date() });
                if (!error) stop();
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
    </article>
  );
}

export const openDiscussion = (box: HTMLElement, props: Props) => mount(box, <Discussion {...props} />);
