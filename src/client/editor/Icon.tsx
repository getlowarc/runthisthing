import * as icons from "../icons.ts";
import { isFolder } from "./files.ts";

export const Icon = ({ svg }: { svg: string }) => <i className="icon-box" aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />;

const kinds = new Map([["html", icons.html], ["css", icons.css], ["js", icons.js], ["mjs", icons.js], ["ts", icons.ts], ["pjs", icons.palette], ["p5", icons.asterisk], ["py", icons.python], ["sql", icons.database], ["lua", icons.moon], ["rb", icons.diamond], ["c", icons.c], ["h", icons.c], ["cpp", icons.cpp], ["cc", icons.cpp], ["hpp", icons.cpp], ["cs", icons.csharp], ["glsl", icons.flame], ["blocks", icons.blocks], ["json", icons.json], ["md", icons.markdown], ["svg", icons.photo]]);

export function FileIcon({ path, open }: { path: string; open?: boolean }) {
  if (isFolder(path)) return <Icon svg={open ? icons.folderOpen : icons.folder} />;
  const kind = path.split(".").pop()!.toLowerCase();
  const svg = kinds.get(kind);
  return <span className={svg ? `kind kind-${kind}` : "kind"}><Icon svg={svg ?? icons.file} /></span>;
}
