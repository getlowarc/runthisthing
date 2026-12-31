// The word filter. It reads fancy letters, look-alikes, numbers used as letters and s.p.a.c.e.d out ones.
// Mild ones like dang, darn, crap, heck and butt are fine

// letters that look like others but aren't the same to a computer. Most fancy fonts turn into plain letters on their own
const same: Record<string, string> = {
  a: "аαᴀɑɐⱥ", b: "вβʙɓ", c: "сᴄƈȼς¢", d: "ԁᴅɖɗđ", e: "еεᴇɛǝəɇ€", f: "ꜰƒɟ", g: "ɢɠɡ", h: "һнʜɦħɥΗ", i: "іιɪɨı", j: "јᴊ", k: "кκᴋƙʞ", l: "ӏʟłɫɭ", m: "мᴍɱΜ",
  n: "пηɴɲŋ", o: "оοᴏøσ", p: "рρᴘƥ", q: "ꞯ", r: "гʀɾɹ", s: "ѕꜱʂ", t: "тτᴛŧʈʇ", u: "υᴜʉʊц", v: "νᴠʋ", w: "ωᴡш", x: "хχ", y: "уγʏʎΥ", z: "ᴢƶΖ",
};
const plain = new Map(Object.entries(same).flatMap(([to, all]) => [...all].map(c => [c, to] as const)));
plain.set("Ν", "n");
for (const start of [0x1f150, 0x1f170, 0x1f1e6]) for (let i = 0; i < 26; i++) plain.set(String.fromCodePoint(start + i), String.fromCharCode(97 + i)); // the ones in circles, boxes and flags

/** The text in plain lowercase letters, and where each one came from */
function flatten(text: string) {
  let flat = "", i = 0;
  const from: number[] = [];
  for (const char of text) {
    for (const c of char.normalize("NFKD").replace(/[\p{M}\p{DI}\p{Cf}]/gu, "")) {
      const to = plain.get(c) ?? plain.get(c.toLowerCase()) ?? c.toLowerCase();
      flat += to;
      for (let n = 0; n < to.length; n++) from.push(i);
    }
    i += char.length;
  }
  return { flat, from };
}

const swaps: Record<string, string> = { a: "[a@4]", b: "[b8]", e: "[e3]", g: "[g9]", i: "[i1!|]", l: "[l1|!]", o: "[o0]", s: "[s5$]", t: "[t7+]", u: "[uv]" };
/** A word with extra letters, l0oks like, d.o.t.s, or if it's 4 letters or more, all s p a c e d out */
const loose = (word: string) => {
  // i and l stand in for each other, but not both at once, or tilts would count
  const letter = (c: string, n: string, gap: string) => [swaps[c] ?? c, ...c === "i" ? ["l"] : c === "l" ? ["i"] : []].map(x => `(?:${x}${gap})${n}${x}`).join("|");
  const all = (gap: string, more: string) => [...word.matchAll(/(.)\1*/g)].map(([run, c]) => `(?:${letter(c!, `{${run.length - 1}${more}}`, gap)})`).join(gap);
  const close = all("[._~·-]?", ",");
  return word.length < 4 ? close : `(?:${close}|${all("[\\s.,_~·-]{1,3}", "")})`;
};

// The list, scrambled so nobody has to read it. Each line is a word, what can come after it and what can come before it. * means it's bad inside of any word.
// To change it, decode it with atob, edit it, and put it back with btoa
const words = atob(`
  ZnVjaywqCm1vdGhlcmYsaW5nfGVyfGVycwpmdWssc3xlcnxpbmd8aW4Kc2hpdCxzfHR5fHRpZXJ8dGVkfHRpbmd8dGVyfGhlYWR8aGVhZHN8c2hvd3xob2xlfGhvbGVzfHBvc3R8cG9zdHN8cG9zdGluZ3xmYWNl
  fGJhZ3xzdGFpbnxsZXNzfGxvYWQsYnVsbHxob3JzZXxkaXB8YmF0fGFwZXxkb2d8aG9seQpiaXRjaCwqCmFzc2hvbGUscwphc3MsZXN8aGF0fGhhdHN8d2lwZXx3aXBlc3xmYWNlfGNsb3duLGR1bWJ8YmFkfGph
  Y2t8c21hcnR8ZmF0fGtpY2t8aGFyZHxsYW1lCmFyc2Usc3xob2xlfGhvbGVzCmRhbW4sZWR8aXR8cyxnb2QKZGFtbWl0LCxnb2QKYmFzdGFyZCxzCnBpc3MsZWR8ZXN8aW5nfGVyfHkKY3VudCxzfHkKdHdhdCxz
  CmRpY2ssc3xoZWFkfGhlYWRzfGZhY2UsKD88IW1vYnlbXHMtXSkKY29jayxzLApjb2Nrc3VjaywqCnB1c3N5CnB1c3NpZXMKcGVuaXMsZXMKdmFnaW5hLHMKdGl0cwp0aXR0aWVzCnRpdHR5CmJvb2Isc3xpZXMK
  Ym9uZXIscwp3aG9yZSxzfGQKc2x1dCxzfHR5CmRvdWNoZWJhZyxzCndhbmssZXJ8ZXJzfGluZwpwb3JuLCoKaGVudGFpLCoKZGlsZG8sKgpibG93am9iLCoKaGFuZGpvYiwqCmN1bXNob3QscwpqaXp6LCoKbWFz
  dHVyYmF0LCoKb3JnYXNtLCoKaG9ybnkKbnVkZXMKbWlsZixzCmFuYWwKd3RmCnN0ZnUKbmlnZ2VyLHN8ZWR8aXNoCm5pZ2dhLHN8egpmYWdnb3QsKgpmYWcscwpyZXRhcmQsc3xlZAp0cmFubnkKdHJhbm5pZXMK
  a2lrZSxzCmdvb2sscwp3ZXRiYWNrLHM=
`).split("\n").map(line => line.split(",") as [string, string?, string?]);
const list = new RegExp(words.map(([word, after, before]) => after === "*" ? `(?<!\\p{L})\\p{L}*?${loose(word)}\\p{L}*`
  : `(?<!\\p{L})${before?.startsWith("(") ? before : before ? `(?:${before})?` : ""}${loose(word)}${after ? `(?:${after})?` : ""}(?!\\p{L})`).join("|"), "gu");

function* find(text: string) {
  const { flat, from } = flatten(text);
  for (const m of flat.matchAll(list)) {
    const [word] = m, at = m.index, numbers = word.replace(/\D/g, "").length, letters = word.replace(/[^\p{L}\p{N}@$!|+]/gu, "").length;
    if (numbers * 2 > letters || letters === 3 && numbers) continue; // just a number, like 455
    if (flat[at - 1] === "#" && /^[0-9a-f]{3,8}(?![\p{L}\p{N}])/u.test(flat.slice(at))) continue; // a color
    const last = from[at + word.length - 1]!;
    yield [from[at]!, last + String.fromCodePoint(text.codePointAt(last)!).length] as const;
  }
}

/** What someone typed, or "" if it's too long, blank or only has letters you can't see */
export const typed = (text: unknown, most: number) => {
  const nice = typeof text === "string" ? text.trim() : "";
  return nice.length <= most && !nice.includes("\0") && /(?!\p{DI})[\p{L}\p{N}\p{P}\p{S}]/u.test(nice) ? nice : "";
};

/** Turns bad words into stars. They're ∗ and not *, since markdown would read those as bold or a line */
export function clean(text: string) {
  let out = "", end = 0;
  for (const [from, to] of find(text)) {
    out += text.slice(end, from) + [...text.slice(from, to)].map(c => /\s/.test(c) ? c : "∗").join("");
    end = to;
  }
  return out + text.slice(end);
}

/** For names, which can't have them at all. BadWord counts as two words */
export const cleanBio = (bio: unknown = "") => typeof bio === "string" && bio.length <= 200 ? clean(bio.trim()) : undefined;
export const isBad = (name: string) => [name, name.replace(/(\p{Ll})(?=\p{Lu})/gu, "$1 ")].some(n => !find(n).next().done);
export const badName = "That name isn't allowed here. Try another.";
