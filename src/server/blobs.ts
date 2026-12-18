// Stores code and pictures. The same thing is only stored once, code is compressed, and forks only store what they changed
import { createHash } from "node:crypto";
import { brotliCompressSync, brotliDecompressSync, constants } from "node:zlib";
import type { D1Database } from "@cloudflare/workers-types";

/** A whole piece of code that others can be stored as changes to */
type Root = { id: number; text: string };
type Blob = { hash: string; packed: number; data: Buffer; base: number | null };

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

export function codeBlob(text: string, root?: Root): Blob {
  const whole = { hash: hash(text), packed: 1, data: pack(text), base: null };
  if (!root) return whole;
  const parts = changes(root.text, text), data = pack(JSON.stringify(parts));
  return data.length < whole.data.length && apply(root.text, parts) === text ? { ...whole, data, base: root.id } : whole;
}
export const pictureBlob = (base64: string): Blob => {
  const data = Buffer.from(base64, "base64");
  return { hash: hash(data), packed: 0, data, base: null };
};

/** Has to be in the same batch as whatever uses it. where can use the values after it */
export const addBlob = (db: D1Database, { hash, packed, data, base }: Blob, where = "1", ...values: unknown[]) => {
  const n = values.length;
  return db.prepare(`INSERT INTO blobs (hash, packed, data, base) SELECT ?${n + 1}, ?${n + 2}, ?${n + 3}, ?${n + 4} WHERE ${where} ON CONFLICT DO NOTHING`).bind(...values, hash, packed, data, base);
};
export const blobId = (hash: string) => `(SELECT id FROM blobs WHERE hash = ${hash})`;

/** which is SQL that finds the blob's id */
export async function readCode(db: D1Database, which: string, ...values: unknown[]): Promise<{ text: string; root: Root } | undefined> {
  const b = await db.prepare(`SELECT b.id, b.packed, b.data, r.id AS rootId, r.packed AS rootPacked, r.data AS rootData FROM blobs b LEFT JOIN blobs r ON r.id = b.base WHERE b.id = (${which})`)
    .bind(...values).first<{ id: number; packed: number; data: Uint8Array; rootId: number | null; rootPacked: number; rootData: Uint8Array }>();
  if (!b) return;
  const text = unpack(b.packed, b.data);
  if (b.rootId === null) return { text, root: { id: b.id, text } };
  const root = { id: b.rootId, text: unpack(b.rootPacked, b.rootData) };
  return { text: apply(root.text, JSON.parse(text)), root };
}
export async function readPicture(db: D1Database, which: string, ...values: unknown[]) {
  const b = await db.prepare(`SELECT data FROM blobs WHERE id = (${which})`).bind(...values).first<{ data: Uint8Array }>();
  return b && Buffer.from(b.data);
}
