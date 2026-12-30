import { isBlocks, isC, isCpp, isCs, isGlsl, isLua, isP5, isPjs, isPy, isRb, isSql, mainOf, type Files } from "./files.ts";

const types = new Map([["js", "text/javascript"], ["mjs", "text/javascript"], ["ts", "text/typescript"], ["css", "text/css"], ["json", "application/json"], ["html", "text/html"], ["svg", "image/svg+xml"]]);

/** The file a link on a page goes to. Nothing for other sites, or for links to the page itself */
export function linked(to: string, page: string) {
  const site = "https://here.invalid/", url = /^[#?]/.test(to) ? null : URL.parse(to, site + page.split("/").map(encodeURIComponent).join("/"));
  if (!url || url.origin + "/" !== site) return "";
  try { return decodeURIComponent(url.pathname.slice(1)); } catch { return url.pathname.slice(1); }
}

// One page with every file inside it, for browsers where runthisthing.dev can't hand out real files. Imports between js files don't work in it
export function build(files: Files) {
  const names = new Map<string, string>();
  const main = mainOf(files) ?? "";
  if (isPjs(main) || isP5(main) || isPy(main) || isSql(main) || isLua(main) || isRb(main) || isC(main) || isCpp(main) || isCs(main) || isGlsl(main) || isBlocks(main)) return { html: "", names: new Map([...files.keys()].map(path => [path, path])) }; // pjs.js, py.js, sql.js, lua.js, rb.js, c.js, glsl.js and blocks.js put those together
  const html = (files.get(main) ?? "")
    .replace(/\b(src|href)=(["'])([^"']+)\2/g, (all, attribute, quote, to) => {
      const path = linked(to, main);
      const text = files.get(path);
      if (text === undefined) return all;
      const type = types.get(path.split(".").pop()!.toLowerCase()) ?? "text/plain";
      const url = `data:${type};charset=utf-8,${encodeURIComponent(text).replaceAll("'", "%27")}`;
      names.set(url, path);
      return `${attribute}=${quote}${url}${quote}`;
    });
  return { html, names };
}
