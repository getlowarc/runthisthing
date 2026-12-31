// Pieces that comments and posts share
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ago } from "../ago.ts";
import { Avatar, PersonLink, Picture, type CardInfo } from "../Card.tsx";
import { Icon } from "../editor/Icon.tsx";
import * as icons from "../icons.ts";
import { format } from "./format.ts";
import { score, type Scored } from "./score.ts";

const thumbs = [[1, "Thumbs-up", icons.thumbUp], [-1, "Thumbs-down", icons.thumbDown]] as const;

export const Votes = ({ on, off, onVote }: { on: Scored; off: boolean; onVote: (vote?: 1 | -1) => void }) => thumbs.map(([v, name, svg]) => (
  <Fragment key={v}>
    <button className="btn" aria-label={name} title={name} aria-pressed={on.vote === v} disabled={off} onClick={() => onVote(on.vote === v ? undefined : v)}><Icon svg={svg} /></button>
    {v === 1 && <span className="score" title="Score">{Math.max(0, score(on))}</span>}
  </Fragment>
));

/** One bar with thumbs-up and the score in one big button, and thumbs-down next to it. Folded, thumbs-down only shows on hover or focus.
 * The highlight is one piece that glides between the two when you change your vote */
export function VoteBar({ on, off, onVote, how }: { on: Scored; off: boolean; onVote: (vote?: 1 | -1) => void; how: "folded" | "open" }) {
  const n = Math.max(0, score(on));
  const vote = (v: 1 | -1) => onVote(on.vote === v ? undefined : v);
  const up = useRef<HTMLButtonElement>(null), down = useRef<HTMLButtonElement>(null);
  const [at, setAt] = useState<{ x: number; w: number }>();
  // it stays where it was when you take your vote back, so it fades out in place
  useLayoutEffect(() => {
    const b = on.vote === 1 ? up.current : on.vote === -1 ? down.current : undefined;
    if (b) setAt({ x: b.offsetLeft, w: b.offsetWidth });
  }, [on.vote, n]);
  return (
    <div role="group" aria-label="Votes" className={"vote-bar" + (how === "folded" && !on.vote ? " is-folded" : "")}>
      {at && <span className={"vote-glide" + (on.vote ? " is-on" : "")} style={{ translate: at.x + "px 0", width: at.w }} aria-hidden="true" />}
      <button ref={up} className="btn" aria-label={`Thumbs-up, score ${n}`} title="Thumbs-up" aria-pressed={on.vote === 1} disabled={off} onClick={() => vote(1)}>
        <span><Icon svg={icons.thumbUp} /><span className="score" key={n}>{n}</span></span>
      </button>
      <button ref={down} className="btn" aria-label="Thumbs-down" title="Thumbs-down" aria-pressed={on.vote === -1} disabled={off} onClick={() => vote(-1)}><Icon svg={icons.thumbDown} /></button>
    </div>
  );
}

// spoilers are plain html, so this catches clicks on any of them
export function spoiler(e: MouseEvent | KeyboardEvent) {
  if ("key" in e && e.key !== "Enter" && e.key !== " ") return;
  const found = (e.target as HTMLElement).closest(".spoiler:not(.is-shown)");
  if (!found) return;
  e.preventDefault();
  found.classList.add("is-shown");
  for (const a of ["role", "tabindex", "aria-label"]) found.removeAttribute(a);
}

/** Closes the edit box, and leaves the keyboard on the [...] it came from */
export function stopEditing(box: HTMLElement | null, close: () => void) {
  flushSync(close);
  box?.querySelector<HTMLElement>(".comment-top .btn-icon")?.focus();
}

// long comments start cut off, so one person can't fill the page
export function Text({ text }: { text: string }) {
  const [tall, setTall] = useState(false);
  const [open, setOpen] = useState(false);
  const inside = useRef<HTMLDivElement>(null);
  const html = useMemo(() => ({ __html: format(text) }), [text]);

  useEffect(() => {
    const watch = new ResizeObserver(() => setTall((inside.current?.offsetHeight ?? 0) > 360));
    watch.observe(inside.current!);
    return () => watch.disconnect();
  }, []);

  return <>
    <div className={tall && !open ? "is-cut" : ""}>
      <div className="doc" ref={inside} onClick={spoiler} onKeyDown={spoiler} dangerouslySetInnerHTML={html} />
    </div>
    {tall && <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Show Less" : "Show More"}</button>}
  </>;
}

export const When = ({ at }: { at: Date }) => <time dateTime={at.toISOString()} title={at.toLocaleString()}>{ago(at)}</time>;

type Did = { by: string; byNick?: string; byEffect?: string; img?: string; did?: string; where?: { name: string; url: string }; program?: Pick<CardInfo, "name" | "img" | "type" | "url">; at: Date; text?: string; children?: ReactNode };
/** One line about what someone did, with what they said and any buttons under it */
export const Activity = ({ by, byNick, byEffect, img, did, program, where, text, at, children }: Did) => (
  <div className="comment activity">
    <Avatar name={byNick || by} img={img} who={by} />
    <div className="comment-body">
      <PersonLink name={by} nick={byNick} effect={byEffect} /> {did} {where && <a className="where" href={where.url}>{where.name}</a>}{where && program && " "}{program && <a href={program.url}><Picture img={program.img} type={program.type} kind="tiny-thumb" />{program.name}</a>} <span className="quiet"><When at={at} /></span>
      {text && <Text text={text} />}
      {children}
    </div>
  </div>
);
