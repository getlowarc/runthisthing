import type { CSSProperties, ReactNode } from "react";
import { Icon } from "./editor/Icon.tsx";
import * as icons from "./icons.ts";
import { avatar, typeIcon, short } from "./page.ts";
import { profileOf } from "./people/bond.ts";
import { drawNick } from "../effects.ts";

export type CardInfo = { id?: string; name: string; by: string; byNick?: string; img: string; type?: string | null; url: string; likes?: number; forks?: number; developers?: number; private?: number };
/** Without onPin it only shows that it's pinned */
type Pin = { pinned?: boolean; onPin?: () => void };

export const compact = (n: number) => short.format(n);

export const Picture = ({ img, type, kind }: { img: string; type?: string | null; kind: string }) => img
  ? <img className={kind} src={img} alt="" loading="lazy" />
  : <span className={kind + " card-empty"} data-look={typeIcon(type)}><Icon svg={icons[typeIcon(type)]} /></span>;

/** With who, their username, pointing at it shows more about them */
export const Avatar = ({ name, img, who }: { name: string; img?: string; who?: string }) => <span className="icon-box" dangerouslySetInnerHTML={{ __html: avatar(name, img, who) }} />;

/** A row of buttons where one is picked, like Recent and Top */
export const Picks = <T extends string>({ label, words, now, onPick }: { label: string; words: readonly T[]; now: T; onPick: (word: T) => void }) => (
  <div className="tabs" role="group" aria-label={label}>
    {words.map(w => <button key={w} type="button" className="btn" aria-pressed={w === now} onClick={() => onPick(w)}><span>{w}</span></button>)}
  </div>
);

export const ShowMore = ({ go }: { go: (b: Element) => unknown }) => <button className="btn btn-second show-more can-load" onClick={e => go(e.currentTarget)}><span>Show More</span></button>;

/** What a program needs for its card or to go on a post */
export const withUrl = (p: any): CardInfo => ({ ...p, url: "/program/" + p.id });

export const Nick = ({ text, effect }: { text: string; effect?: string }) => {
  if (!effect) return text;
  const { name, parts, style } = drawNick(text, effect);
  return <span className={name} style={style as CSSProperties}>{parts.map((part, i) => i % 2 ? <i key={i} style={{ "--n": String((i - 1) / 2) } as CSSProperties}>{part}</i> : part)}</span>;
};

export const PersonLink = ({ name, nick, effect, className }: { name: string; nick?: string; effect?: string; className?: string }) => <>
  <a className={className} href={profileOf(name)} title={"@" + name}><Nick text={nick || name} effect={effect} /></a>
  {nick && nick !== name && className !== "card-by" && <>{" "}<span className="handle quiet">@{name}</span></>}
</>;

type Shell = Pin & { name: string; url: string; picture: ReactNode; who: ReactNode; counts?: readonly (readonly [svg: string, n: number, word: string])[]; hidden?: string; newTab?: boolean };
const Shell = ({ name, url, picture, who, counts, hidden, newTab, pinned, onPin }: Shell) => (
  <article className="card">
    {picture}
    <div className="card-info">
      <a className="card-name" dir="auto" href={url} target={newTab ? "_blank" : undefined} title={name}>{hidden && <span className="is-private" title={hidden}><Icon svg={icons.lock} /><span className="unseen">{hidden} </span></span>}{name}</a>
      <div className="card-who">
        {who}
        {onPin ? <button className="card-pin" aria-label={"Pin " + name} title={pinned ? "Unpin" : "Pin"} aria-pressed={!!pinned} onClick={onPin}><Icon svg={icons.pin} /></button>
          : pinned && <span className="card-pin" role="img" aria-label="Pinned" title="Pinned"><Icon svg={icons.pin} /></span>}
      </div>
      {counts && (
        <div className="card-counts">
          {counts.map(([svg, n, word]) => (
            <span key={word} title={`${n} ${word}`}><Icon svg={svg} />{compact(n)}<span className="unseen"> {word}</span></span>
          ))}
        </div>
      )}
    </div>
  </article>
);

export const Card = ({ name, by, byNick, img, type, url, likes, forks, developers, private: hidden, pinned, onPin }: CardInfo & Pin) => (
  <Shell name={name} url={url} newTab hidden={hidden ? hidden === 2 ? "Under Review" : "Private" : undefined} pinned={pinned} onPin={onPin} picture={<Picture img={img} type={type} kind="card-thumb" />} who={<PersonLink name={by} nick={byNick} className="card-by" />}
    counts={likes === undefined ? undefined : [[icons.thumbUp, likes, "likes"], [icons.fork, forks ?? 0, "forks"], [icons.users, developers ?? 1, "collaborators"]]} />
);

export type TeamInfo = { name: string; img?: string; role: string; members: number; programs: number; pinned?: number; joined: number };
export const TeamCard = ({ name, img, role, members, programs, pinned, onPin }: TeamInfo & { onPin?: () => void }) => (
  <Shell name={name} url={"/team/" + encodeURIComponent(name)} pinned={!!pinned} onPin={onPin} who={role === "member" ? <span className="quiet">Member</span> : <span className="badge">{role}</span>}
    picture={img ? <img className="card-thumb" src={img} alt="" loading="lazy" /> : <span className="card-thumb card-empty" data-look="team"><Icon svg={icons.team} /></span>}
    counts={[[icons.users, members, members === 1 ? "member" : "members"], [icons.world, programs, programs === 1 ? "program" : "programs"]]} />
);
