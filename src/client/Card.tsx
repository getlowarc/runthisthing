import { Icon } from "./editor/Icon.tsx";
import * as icons from "./icons.ts";
import { typeIcon } from "./page.ts";
import { profileOf } from "./people/bond.ts";

export type CardInfo = { id?: string; name: string; by: string; byNick?: string; img: string; type?: string | null; url: string; likes?: number; forks?: number; developers?: number };

const short = new Intl.NumberFormat("en", { notation: "compact" });
export const compact = (n: number) => short.format(n);

export const Picture = ({ img, type, kind }: { img: string; type?: string | null; kind: string }) => img
  ? <img className={kind} src={img} alt="" loading="lazy" />
  : <span className={kind + " card-empty"}><Icon svg={icons[typeIcon(type)]} /></span>;

/** With who, their username, pointing at it shows more about them */
export const Avatar = ({ name, img, who }: { name: string; img?: string; who?: string }) => img
  ? <img className="avatar" data-who={who} src={img} alt="" />
  : <span className="avatar" data-who={who} aria-hidden="true">{[...name][0]?.toUpperCase()}</span>;

export const PersonLink = ({ name, nick, className }: { name: string; nick?: string; className?: string }) => <>
  <a className={className} href={profileOf(name)} title={"@" + name}>{nick || name}</a>
  {nick && nick !== name && className !== "card-by" && <>{" "}<span className="handle quiet">@{name}</span></>}
</>;

export const Card = ({ name, by, byNick, img, type, url, likes, forks, developers, kind = "" }: CardInfo & { kind?: string }) => (
  <article className={"card " + kind}>
    <Picture img={img} type={type} kind="card-thumb" />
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
