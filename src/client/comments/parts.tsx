// Pieces that comments and posts share
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { mount } from "../mount.ts";
import { onLeave } from "../visit.ts";
import { urgent } from "../../reasons.ts";
import { Icon } from "../editor/Icon.tsx";
import * as icons from "../icons.ts";
import { format } from "./format.ts";
import { score, type Scored } from "./score.ts";

const thumbs = [[1, "Thumbs-up", icons.thumbUp], [-1, "Thumbs-down", icons.thumbDown]] as const;

export const Votes = ({ on, off, onVote }: { on: Scored; off: boolean; onVote: (vote?: 1 | -1) => void }) => thumbs.map(([v, name, svg]) => (
  <Fragment key={v}>
    <button className={"btn" + (on.vote === v ? " is-selected" : "")} aria-label={name} title={name} aria-pressed={on.vote === v} disabled={off} onClick={() => onVote(on.vote === v ? undefined : v)}><Icon svg={svg} /></button>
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
      <button ref={up} className={"btn" + (on.vote === 1 ? " is-selected" : "")} aria-label={`Thumbs-up, score ${n}`} title="Thumbs-up" aria-pressed={on.vote === 1} disabled={off} onClick={() => vote(1)}>
        <span><Icon svg={icons.thumbUp} /><span className="score" key={n}>{n}</span></span>
      </button>
      <button ref={down} className={"btn" + (on.vote === -1 ? " is-selected" : "")} aria-label="Thumbs-down" title="Thumbs-down" aria-pressed={on.vote === -1} disabled={off} onClick={() => vote(-1)}><Icon svg={icons.thumbDown} /></button>
    </div>
  );
}

const usual = ["Mean or bullying", "Spam", "Shares personal information", "Not appropriate", ...urgent, "Something else"];
export const showModal = (d: HTMLDialogElement | null) => { if (d && !d.open) d.showModal(); };

type AskProps = { what: "delete" | "report"; thing: string; by: string; reasons?: string[]; onClose: () => void; onDelete?: () => void; onReport: (reason: string, details: string) => void };

export const Ask = ({ what, thing, by, reasons = usual, onClose, onDelete, onReport }: AskProps) => (
  <dialog className="ask" ref={showModal} aria-labelledby="ask" onClose={onClose}>
    {what === "delete" ? <>
      <p id="ask">Delete this {thing}? You can't undo this.</p>
      <form method="dialog">
        <button className="btn btn-second"><span>Cancel</span></button>
        <button className="btn btn-danger" onClick={onDelete}><span>Delete</span></button>
      </form>
    </> : (
      <form method="dialog" onSubmit={e => {
        const said = new FormData(e.currentTarget);
        if ((e.nativeEvent as SubmitEvent).submitter?.dataset.send) onReport(String(said.get("reason")), String(said.get("details")));
      }}>
        <fieldset>
          <legend id="ask">What's wrong with {thing === "profile" ? `${by}'s profile` : thing === "team" ? by : `this ${thing} by ${by}`}?</legend>
          {reasons.map(r => <label key={r}><input type="radio" name="reason" value={r} required />{r}</label>)}
        </fieldset>
        <label>Anything else we should know? <textarea name="details" rows={2} maxLength={500} /></label>
        <p className="quiet">{by} won't be told it was you.</p>
        <button type="button" className="btn btn-second" onClick={e => e.currentTarget.closest("dialog")!.close()}><span>Cancel</span></button>
        <button className="btn btn-danger" data-send="yes"><span>Report</span></button>
      </form>
    )}
  </dialog>
);

/** The report box, for pages that aren't React */
export function askReport(thing: string, by: string, onReport: AskProps["onReport"]) {
  const box = document.body.appendChild(document.createElement("div"));
  const root = mount(box, <Ask what="report" thing={thing} by={by} onReport={onReport} onClose={() => { root.unmount(); box.remove(); }} />);
  onLeave(() => box.remove());
}

// spoilers are plain html, so this catches clicks on any of them
function spoiler(e: MouseEvent | KeyboardEvent) {
  if ("key" in e && e.key !== "Enter" && e.key !== " ") return;
  const found = (e.target as HTMLElement).closest(".spoiler:not(.is-shown)");
  if (!found) return;
  e.preventDefault();
  found.classList.add("is-shown");
  for (const a of ["role", "tabindex", "aria-label"]) found.removeAttribute(a);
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
    {tall && <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Show less" : "Show more"}</button>}
  </>;
}
