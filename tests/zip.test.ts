import assert from "node:assert/strict";
import { test } from "node:test";
import { crc32 } from "node:zlib";
import { readText } from "../src/client/editor/addFiles.ts";
import { mainKey } from "../src/client/editor/files.ts";
import { zip } from "../src/client/zip.ts";

/** Reads one back from the list at its end, like a real unzipper */
async function unzip(blob: Blob) {
  const b = Buffer.from(await blob.arrayBuffer()), end = b.length - 22, found: [string, string][] = [];
  assert.equal(b.readUInt32LE(end), 0x06054b50);
  let at = b.readUInt32LE(end + 16);
  assert.equal(at + b.readUInt32LE(end + 12), end);
  for (let i = 0; i < b.readUInt16LE(end + 10); i++) {
    assert.equal(b.readUInt32LE(at), 0x02014b50);
    const size = b.readUInt16LE(at + 28), name = b.subarray(at + 46, at + 46 + size), start = b.readUInt32LE(at + 42);
    // the same details are in both places
    assert.equal(b.readUInt32LE(start), 0x04034b50);
    assert.deepEqual(b.subarray(start + 4, start + 30), b.subarray(at + 6, at + 32));
    assert.deepEqual(b.subarray(start + 30, start + 30 + size), name);
    const data = b.subarray(start + 30 + size, start + 30 + size + b.readUInt32LE(at + 24));
    assert.deepEqual([b.readUInt16LE(at + 8), b.readUInt16LE(at + 10), b.readUInt32LE(at + 16), b.readUInt32LE(at + 20)], [0x800, 0, crc32(data), data.length]);
    assert.equal(b.readUInt32LE(at + 38), name.toString().endsWith("/") ? 16 : 0);
    found.push([name.toString(), data.toString()]);
    at += 46 + size;
  }
  assert.equal(at, end);
  return { found, time: b.readUInt16LE(10), day: b.readUInt16LE(12) };
}

test("downloading makes a real .zip", async () => {
  const files: [string, string][] = [["index.html", "<p>hi é 🚀</p>\n"], ["js/", ""], ["js/game.js", "1".repeat(70000)], ["日本 é.txt", ""]];
  const { found, time, day } = await unzip(zip(new Map([...files, [mainKey, "index.html"]]), new Date(2026, 11, 30, 13, 45, 20)));
  assert.deepEqual(found, files);
  assert.deepEqual([day >> 9, day >> 5 & 15, day & 31, time >> 11, time >> 5 & 63, time & 31], [46, 12, 30, 13, 45, 10]);
  assert.deepEqual((await unzip(zip(new Map()))).found, []);
});

test("adding files only takes text", async () => {
  const read = async (...all: [string, BlobPart][]) => readText(all.map(([path, data]) => [path, new File([data], path.split("/").at(-1)!)]));
  const { files, bad, error } = await read(["a.txt", "\ufeffone\r\ntwo\rthree\n"], ["art/é.js", "é"], ["art/cat.png", Uint8Array.of(137, 80, 78, 71, 255)], ["nul.bin", "a\0b"], ["empty.txt", ""]);
  assert.deepEqual([[...files], bad, error], [[["a.txt", "one\ntwo\nthree\n"], ["art/é.js", "é"], ["empty.txt", ""]], ["cat.png", "nul.bin"], undefined]);

  const half = "x".repeat(2_500_000);
  assert.deepEqual([(await read(["a", half], ["b", half])).error, (await read(["a", half], ["b", half], ["c", "x"])).error], [undefined, "That's too big. All the files together can be about 5 MB."]);
  const many = (n: number) => read(...Array.from({ length: n }, (_, i): [string, string] => ["f" + i, ""]));
  assert.deepEqual([(await many(500)).files.size, (await many(501)).error], [500, "That's too many files."]);
});
