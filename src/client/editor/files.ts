// A program's files. Keys are paths, and folders end with a slash and have no text
export type Files = ReadonlyMap<string, string>;

export const isFolder = (path: string) => path.endsWith("/");
export const parentOf = (path: string) => path.slice(0, path.lastIndexOf("/", path.length - 2) + 1);
export const nameOf = (path: string) => path.slice(parentOf(path).length).replace("/", "");

export const isIn = (path: string, target: string) => path === target || (isFolder(target) && path.startsWith(target));
export const movePath = (path: string, from: string, to: string) => isIn(path, from) ? to + path.slice(from.length) : path;

// Which page runs first, if it isn't index.html. It's kept with the files so saves, forks and suggestions all have it too
export const mainKey = ".main";
export const isPjs = (path: string) => /\.pjs$/i.test(path);
export const isP5 = (path: string) => /\.p5$/i.test(path);
export const isPy = (path: string) => /\.py$/i.test(path);
export const isSql = (path: string) => /\.sql$/i.test(path);
export const isLua = (path: string) => /\.lua$/i.test(path);
export const isRb = (path: string) => /\.rb$/i.test(path);
export const isC = (path: string) => /\.c$/i.test(path);
export const isCpp = (path: string) => /\.(cpp|cc)$/i.test(path);
export const isCs = (path: string) => /\.cs$/i.test(path);
export const isGlsl = (path: string) => /\.glsl$/i.test(path);
export const isBlocks = (path: string) => /\.blocks$/i.test(path);
export const isPage = (path: string) => /\.html$/i.test(path) || isPjs(path) || isP5(path) || isPy(path) || isSql(path) || isLua(path) || isRb(path) || isC(path) || isCpp(path) || isCs(path) || isGlsl(path) || isBlocks(path);
export const mainOf = (files: Files) => [files.get(mainKey), "index.html"].find(path => path && isPage(path) && files.has(path));
export function setMain(files: Files, path = "") {
  const after = new Map(files);
  if (isPage(path) && path !== "index.html") after.set(mainKey, path);
  else after.delete(mainKey);
  return after;
}

const inOrder = new Intl.Collator(undefined, { numeric: true }).compare; // a lot faster than localeCompare
export function list(files: Files, folder: string) {
  const found = new Set<string>();
  for (const path of files.keys()) {
    if (path === folder || path === mainKey || !path.startsWith(folder)) continue;
    const end = path.indexOf("/", folder.length);
    found.add(end < 0 ? path : path.slice(0, end + 1));
  }
  return [...found].sort((a, b) => +isFolder(b) - +isFolder(a) || inOrder(nameOf(a), nameOf(b)));
}

// folders stay around after their last file leaves. Not if there's still one named the same but for the capitals, since that can't be saved
const keep = (files: Map<string, string>, folder: string) => !folder || [...files.keys()].some(p => p.toLowerCase().startsWith(folder.toLowerCase())) ? files : files.set(folder, "");

export const add = (files: Files, path: string) => new Map(files).set(path, "");
/** Leaves out anything that's already inside one of the others */
export const outermost = (paths: string[]) => paths.filter(p => !paths.some(other => other !== p && isIn(p, other)));

export function remove(files: Files, path: string) {
  const main = mainOf(files), after = keep(new Map([...files].filter(([p]) => !isIn(p, path))), parentOf(path));
  return main && isIn(main, path) ? setMain(after) : after;
}
/** The import blocks in a .blocks file keep up when something moves */
function moveImports(text: string, from: string, to: string) {
  if (!text.includes('"import"')) return text;
  try {
    const file = JSON.parse(text), moved = file.blocks.blocks.filter((b: any) => b.type === "import" && b.fields?.FILE && isIn(b.fields.FILE, from));
    for (const b of moved) b.fields.FILE = movePath(b.fields.FILE, from, to);
    return moved.length ? JSON.stringify(file, null, 1) : text;
  } catch { return text; }
}
export function move(files: Files, from: string, to: string) {
  const main = mainOf(files), after = keep(new Map([...files].map(([p, text]) => [movePath(p, from, to), isBlocks(p) ? moveImports(text, from, to) : text])), parentOf(from));
  return main && isIn(main, from) ? setMain(after, movePath(main, from, to)) : after;
}

const badPart = (p: string) => !p || p !== p.trim() || p === "." || p === ".." || /[\\:*?"<>|\x00-\x1f]/.test(p);

/** Why a name can't be used, or undefined if it's fine. a/b.js makes the folder too */
export function nameError(files: Files, folder: string, name: string, self?: string) {
  const parts = name.split("/");
  if (!name.trim()) return "Type a name.";
  if (name.length > 200) return "That name is too long.";
  if (parts.some(badPart) || (folder + name).toLowerCase() === mainKey) return "That name won't work. Try letters, numbers, dots and dashes.";
  const all = [...files.keys()].filter(p => !self || !isIn(p, self)).map(p => p.toLowerCase());
  const path = (folder + name).toLowerCase();
  if (all.some(p => p === path || p.startsWith(path + "/"))) return `${name} already exists here.`;
  const inFile = parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join("/")).find(p => all.includes((folder + p).toLowerCase()));
  if (inFile) return `${inFile} is a file, not a folder.`;
}

export const sameFiles = (a: Files, b: Files) => a === b || (a.size === b.size && [...a].every(([path, text]) => b.get(path) === text));

/** Checks a whole program. The server uses this, since people can send it anything */
export function filesError(files: [string, unknown][]) {
  if (files.length > 500) return "That's too many files.";
  const plain = (path: string) => path.replace(/\/$/, "").toLowerCase();
  const names = new Set(files.map(([path]) => path.toLowerCase()));
  if (names.size < files.length) return "Two files have the same name.";
  for (const [path, text] of files) {
    const parts = plain(path).split("/");
    if (path.length > 500 || parts.some(badPart)) return `${path.slice(0, 50)} isn't a name that works.`;
    if (typeof text !== "string" || text.includes("\0") || (isFolder(path) && text)) return `${path.slice(0, 50)} isn't a text file.`;
    const inFile = parts.map((_, i) => parts.slice(0, i + 1).join("/")).find(p => names.has(p) && p !== path.toLowerCase());
    if (inFile) return `${inFile} is a file, not a folder.`;
  }
}
