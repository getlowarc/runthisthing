// Makes a .zip of a program's files. They aren't squeezed, code is small
import { isFolder, mainKey, type Files } from "./editor/files.ts";

const table = Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? n >>> 1 ^ 0xedb88320 : n >>> 1; return n; });
const crc = (data: Uint8Array) => ~data.reduce((c, byte) => table[(c ^ byte) & 255]! ^ c >>> 8, -1) >>> 0;
const bytes = (...parts: [size: 2 | 4, n: number][]) => Uint8Array.from(parts.flatMap(([size, n]) => Array.from({ length: size }, (_, i) => n >>> 8 * i & 255)));

export function zip(files: Files, now = new Date()) {
  const text = new TextEncoder(), start: Uint8Array<ArrayBuffer>[] = [], list: Uint8Array<ArrayBuffer>[] = [];
  const time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, day = now.getFullYear() - 1980 << 9 | now.getMonth() + 1 << 5 | now.getDate();
  const size = (all: Uint8Array[]) => all.reduce((n, part) => n + part.length, 0);
  let count = 0;
  for (const [path, code] of files) {
    if (path === mainKey) continue; // only the site knows what that is
    const name = text.encode(path), data = text.encode(isFolder(path) ? "" : code);
    // 0x800 says the names are UTF-8
    const about = bytes([2, 20], [2, 0x800], [2, 0], [2, time], [2, day], [4, crc(data)], [4, data.length], [4, data.length], [2, name.length], [2, 0]), at = size(start);
    start.push(bytes([4, 0x04034b50]), about, name, data);
    list.push(bytes([4, 0x02014b50], [2, 20]), about, bytes([2, 0], [2, 0], [2, 0], [4, isFolder(path) ? 16 : 0], [4, at]), name);
    count++;
  }
  return new Blob([...start, ...list, bytes([4, 0x06054b50], [2, 0], [2, 0], [2, count], [2, count], [4, size(list)], [4, size(start)], [2, 0])], { type: "application/zip" });
}

export function download(name: string, files: Files) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(zip(files));
  a.download = (name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "").trim().replace(/\.+$/, "") || "program") + ".zip";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
