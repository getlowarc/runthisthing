import { Icon } from "./editor/Icon.tsx";
import * as icons from "./icons.ts";
import { profileOf } from "./people/bond.ts";

export type Program = { id?: string; name: string; by: string; byNick?: string; img: string; url: string; likes?: number; forks?: number; developers?: number };

const short = new Intl.NumberFormat("en", { notation: "compact" });
export const compact = (n: number) => short.format(n);

export const Picture = ({ img, kind }: { img: string; kind: string }) => img
  ? <img className={kind} src={img} alt="" loading="lazy" />
  : <span className={kind + " card-empty"}><Icon svg={icons.play} /></span>;

/** With who, their username, pointing at it shows more about them */
export const Avatar = ({ name, img, who }: { name: string; img?: string; who?: string }) => img
  ? <img className="avatar" data-who={who} src={img} alt="" />
  : <span className="avatar" data-who={who} aria-hidden="true">{[...name][0]?.toUpperCase()}</span>;

export const PersonLink = ({ name, nick, className }: { name: string; nick?: string; className?: string }) => <>
  <a className={className} href={profileOf(name)} title={"@" + name}>{nick || name}</a>
  {nick && nick !== name && className !== "card-by" && <>{" "}<span className="handle quiet">@{name}</span></>}
</>;

export const Card = ({ name, by, byNick, img, url, likes, forks, developers, kind = "" }: Program & { kind?: string }) => (
  <article className={"card " + kind}>
    <Picture img={img} kind="card-thumb" />
    <div className="card-info">
      <a className="card-name" href={url} target="_blank" title={name}>{name}</a>
      <PersonLink name={by} nick={byNick} className="card-by" />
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
