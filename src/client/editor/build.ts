import type { Files } from "./files.ts";

const types = new Map([["js", "text/javascript"], ["mjs", "text/javascript"], ["css", "text/css"], ["json", "application/json"], ["html", "text/html"], ["svg", "image/svg+xml"]]);

// One page with every file inside it, for browsers where runthisthing.dev can't hand out real files. Imports between js files don't work in it
export function build(files: Files) {
  const names = new Map<string, string>();
  const html = (files.get("index.html") ?? "<p>No index.html file.</p>")
    .replace(/\b(src|href)=(["'])(?:\.?\/)?([^"']+)\2/g, (all, attribute, quote, path) => {
      const text = files.get(path);
      if (text === undefined) return all;
      const type = types.get(path.split(".").pop().toLowerCase()) ?? "text/plain";
      const url = `data:${type};charset=utf-8,${encodeURIComponent(text).replaceAll("'", "%27")}`;
      names.set(url, path);
      return `${attribute}=${quote}${url}${quote}`;
    });
  return { html, names };
}
