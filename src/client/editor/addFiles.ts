// Files and folders from someone's computer. Only code and text, the same as anything you can make here
import type { Files } from "./files.ts";

type Entry = [path: string, file: File];
const most = 500, biggest = 5_000_000, junk = /(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini|\.git|__MACOSX|node_modules)(\/|$)/i;

async function walk(entry: FileSystemEntry | null, found: Entry[]): Promise<void> {
  if (!entry || junk.test(entry.fullPath) || found.length > most) return;
  if (entry.isFile) return void found.push([entry.fullPath.slice(1), await new Promise<File>((done, fail) => (entry as FileSystemFileEntry).file(done, fail))]);
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  for (;;) { // it only gives some at a time
    const some = await new Promise<FileSystemEntry[]>((done, fail) => reader.readEntries(done, fail));
    if (!some.length) return;
    for (const one of some) await walk(one, found);
  }
}
/** What got dropped. The browser forgets it after the event, so this has to start right away */
export async function dropped(data: DataTransfer) {
  const entries = [...data.items].map(i => i.webkitGetAsEntry()), found: Entry[] = [];
  for (const entry of entries) await walk(entry, found);
  return found;
}

/** bad is the names of the ones that aren't text */
export async function readText(all: Entry[]): Promise<{ files: Files; bad: string[]; error?: string }> {
  const files = new Map<string, string>(), bad: string[] = [];
  if (all.length > most) return { files, bad, error: "That's too many files." };
  if (all.reduce((n, [, file]) => n + file.size, 0) > biggest) return { files, bad, error: "That's too big. All the files together can be about 5 MB." };
  // a new decoder each time, since Firefox's doesn't start over after a file that isn't text
  for (const [path, file] of all) try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
    if (text.includes("\0")) throw 0;
    files.set(path, text.replace(/\r\n?/g, "\n")); // the editor only has \n
  } catch { bad.push(file.name); }
  return { files, bad };
}
