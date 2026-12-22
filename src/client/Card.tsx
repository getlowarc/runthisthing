import { Icon } from "./editor/Icon.tsx";
import * as icons from "./icons.ts";
import { avatar, typeIcon } from "./page.ts";
import { profileOf } from "./people/bond.ts";

export type CardInfo = { id?: string; name: string; by: string; byNick?: string; img: string; type?: string | null; url: string; likes?: number; forks?: number; developers?: number };
/** Without onPin it only shows that it's pinned */
type Pin = { pinned?: boolean; onPin?: () => void };

const short = new Intl.NumberFormat("en", { notation: "compact" });
export const compact = (n: number) => short.format(n);

export const Picture = ({ img, type, kind }: { img: string; type?: string | null; kind: string }) => img
  ? <img className={kind} src={img} alt="" loading="lazy" />
  : <span className={kind + " card-empty"}><Icon svg={icons[typeIcon(type)]} /></span>;

/** With who, their username, pointing at it shows more about them */
export const Avatar = ({ name, img, who }: { name: string; img?: string; who?: string }) => <span className="icon-box" dangerouslySetInnerHTML={{ __html: avatar(name, img, who) }} />;

/** A row of buttons where one is picked, like Recent and Top */
export const Picks = <T extends string>({ label, words, now, onPick }: { label: string; words: readonly T[]; now: T; onPick: (word: T) => void }) => (
  <div className="tabs" role="group" aria-label={label}>
    {words.map(w => <button key={w} type="button" className="btn" aria-pressed={w === now} onClick={() => onPick(w)}><span>{w}</span></button>)}
  </div>
);

export const PersonLink = ({ name, nick, className }: { name: string; nick?: string; className?: string }) => <>
  <a className={className} href={profileOf(name)} title={"@" + name}>{nick || name}</a>
  {nick && nick !== name && className !== "card-by" && <>{" "}<span className="handle quiet">@{name}</span></>}
</>;

export const Card = ({ name, by, byNick, img, type, url, likes, forks, developers, pinned, onPin }: CardInfo & Pin) => (
  <article className="card">
    <Picture img={img} type={type} kind="card-thumb" />
    <div className="card-info">
      <a className="card-name" href={url} target="_blank" title={name}>{name}</a>
      <div className="card-who">
        <PersonLink name={by} nick={byNick} className="card-by" />
        {onPin ? <button className="card-pin" aria-label={"Pin " + name} title={pinned ? "Unpin" : "Pin"} aria-pressed={!!pinned} onClick={onPin}><Icon svg={icons.pin} /></button>
          : pinned && <span className="card-pin" role="img" aria-label="Pinned" title="Pinned"><Icon svg={icons.pin} /></span>}
      </div>
      {likes !== undefined && (
        <div className="card-counts">
          {([[icons.thumbUp, likes, "likes"], [icons.fork, forks ?? 0, "forks"], [icons.users, developers ?? 1, "developers"]] as const).map(([svg, n, word]) => (
            <span key={word} title={`${n} ${word}`}><Icon svg={svg} />{compact(n)}<span className="unseen"> {word}</span></span>
          ))}
        </div>
      )}
    </div>
  </article>
);
