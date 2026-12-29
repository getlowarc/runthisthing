// Stores code and pictures. The same thing is only stored once, code is compressed, and forks only store what they changed
import { createHash, randomUUID } from "node:crypto";
import { brotliCompressSync, brotliDecompressSync, constants } from "node:zlib";
import type { D1Database, R2Bucket } from "@cloudflare/workers-types";
import { isBlocks, isC, isCpp, isCs, isGlsl, isLua, isPjs, isPy, isRb, isSql, usesP5 } from "../client/editor/files.ts";

/** A whole piece of code that others can be stored as changes to */
type Root = { id: number; text: string };
type Blob = { hash: string; packed: number; data: Buffer; base: number | null; file?: string; type?: string };

// Anything this big goes in R2, the rest is quicker to get from the database
const big = 10_000;
let files: R2Bucket;
export const useFiles = (bucket: R2Bucket) => { files = bucket; };

const hash = (data: string | Buffer) => createHash("sha256").update(data).digest("base64");
const pack = (text: string) => brotliCompressSync(text, { params: { [constants.BROTLI_PARAM_QUALITY]: 5, [constants.BROTLI_PARAM_SIZE_HINT]: Buffer.byteLength(text) } });
const unpack = (packed: number, data: Uint8Array) => (packed ? brotliDecompressSync(Buffer.from(data)) : Buffer.from(data)).toString();

// Code is JSON, so this is where its lines end
const end = "\\n";

/** What changed from one text to another: new text, or [line, how many] to copy from the old one. It takes the same time no matter what's in them */
export function changes(from: string, to: string) {
  const a = from.split(end), b = to.split(end), found = new Map<string, number>(), parts: (string | [number, number])[] = [];
  for (let i = a.length - 2; i >= 0; i--) found.set(a[i] + end + a[i + 1], i); // two lines at a time, or every } would match
  let added: string[] = [];
  const flush = () => { if (added.length) parts.push(added.join(end)); added = []; };
  for (let i = 0; i < b.length;) {
    const start = i === 0 && a[0] === b[0] ? 0 : found.get(b[i] + end + b[i + 1]);
    if (start === undefined) { added.push(b[i++]!); continue; }
    let n = 1;
    while (i + n < b.length && start + n < a.length && a[start + n] === b[i + n]) n++;
    flush();
    parts.push([start, n]);
    i += n;
  }
  flush();
  return parts;
}
export function apply(from: string, parts: ReturnType<typeof changes>) {
  const a = from.split(end);
  return parts.map(p => typeof p === "string" ? p : a.slice(p[0], p[0] + p[1]).join(end)).join(end);
}

// quotes inside files have a \ before them, so this only finds the real one. Reading all of it as JSON is slow on big ones
const typeOf = (code: string) => {
  const asked = /"\.main":("(?:[^"\\]|\\.)*")/.exec(code)?.[1], main = asked ?? '"index.html"', at = code.indexOf(main + ":");
  if (at < 0) return;
  const path = JSON.parse(main);
  return isPjs(path) ? "pjs" : isPy(path) ? "python" : isSql(path) ? "sql" : isLua(path) ? "lua" : isRb(path) ? "ruby" : isC(path) ? "c" : isCpp(path) ? "cpp" : isCs(path) ? "csharp" : isGlsl(path) ? "shader" : isBlocks(path) ? "blocks" : usesP5(/^"(?:[^"\\]|\\.)*/.exec(code.slice(at + main.length + 1, at + 20_000))?.[0] ?? "") ? "p5" : undefined;
};

export function codeBlob(text: string, root?: Root): Blob {
  const whole = { hash: hash(text), packed: 1, data: pack(text), base: null, type: typeOf(text) };
  if (!root || text.split(end, 300_001).length > 300_000) return whole; // comparing that many lines takes too much memory
  const parts = changes(root.text, text), data = pack(JSON.stringify(parts));
  return data.length < whole.data.length && apply(root.text, parts) === text ? { ...whole, data, base: root.id } : whole;
}
export const pictureBlob = (base64: string): Blob => {
  const data = Buffer.from(base64, "base64");
  return { hash: hash(data), packed: 0, data, base: null };
};

/** Puts the big ones in R2. Has to be right before the batch. They start out in the trash, in case the batch doesn't work */
export const upload = (db: D1Database, ...blobs: (Blob | undefined)[]) => Promise.all(blobs.map(async b => {
  if (!b || b.data.length < big) return;
  const file = randomUUID();
  await db.prepare("INSERT INTO trash VALUES (?, ?)").bind(file, Date.now()).run();
  await files.put(file, b.data);
  b.file = file;
}));
/** Waits a week, so going back to a backup of the database still finds them */
export async function emptyTrash(db: D1Database, now = Date.now()) {
  for (;;) {
    const names = (await db.prepare("SELECT file FROM trash WHERE added < ? LIMIT 1000").bind(now - 7 * 86400000).all<{ file: string }>()).results.map(r => r.file);
    if (!names.length) return;
    await files.delete(names);
    await db.prepare("DELETE FROM trash WHERE file IN (SELECT value FROM json_each(?))").bind(JSON.stringify(names)).run();
  }
}

/** Has to be in the same batch as whatever uses it. where can use the values after it */
export const addBlob = (db: D1Database, { hash, packed, data, base, file, type }: Blob, where = "1", ...values: unknown[]) => {
  const n = values.length;
  return db.prepare(`INSERT INTO blobs (hash, packed, data, base, file, type) SELECT ?${n + 1}, ?${n + 2}, ?${n + 3}, ?${n + 4}, ?${n + 5}, ?${n + 6} WHERE ${where} ON CONFLICT DO NOTHING`).bind(...values, hash, packed, file ? Buffer.alloc(0) : data, base, file ?? null, type ?? null);
};
export const blobId = (hash: string) => `(SELECT id FROM blobs WHERE hash = ${hash})`;

const bytes = async (data: Uint8Array, file: string | null) => {
  if (!file) return Buffer.from(data);
  const found = await files.get(file);
  if (!found) throw new Error("Missing from R2: " + file);
  return Buffer.from(await found.arrayBuffer());
};

/** which is SQL that finds the blob's id */
export async function readCode(db: D1Database, which: string, ...values: unknown[]): Promise<{ text: string; root: Root } | undefined> {
  const b = await db.prepare(`SELECT b.id, b.packed, b.data, b.file, r.id AS rootId, r.packed AS rootPacked, r.data AS rootData, r.file AS rootFile FROM blobs b LEFT JOIN blobs r ON r.id = b.base WHERE b.id = (${which})`)
    .bind(...values).first<{ id: number; packed: number; data: Uint8Array; file: string | null; rootId: number | null; rootPacked: number; rootData: Uint8Array; rootFile: string | null }>();
  if (!b) return;
  const [data, rootData] = await Promise.all([bytes(b.data, b.file), b.rootId === null ? undefined : bytes(b.rootData, b.rootFile)]);
  const text = unpack(b.packed, data);
  if (b.rootId === null) return { text, root: { id: b.id, text } };
  const root = { id: b.rootId, text: unpack(b.rootPacked, rootData!) };
  return { text: apply(root.text, JSON.parse(text)), root };
}
export async function readPicture(db: D1Database, which: string, ...values: unknown[]) {
  const b = await db.prepare(`SELECT data, file FROM blobs WHERE id = (${which})`).bind(...values).first<{ data: Uint8Array; file: string | null }>();
  return b && bytes(b.data, b.file);
}
