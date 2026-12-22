// QR codes for two-step sign-in. Only one size (version 6, level L), so it fits up to 134 plain letters
const size = 41, format = "111011111000100";

const times = (a: number, b: number) => {
  let r = 0;
  for (; b; b >>= 1, a = a << 1 ^ (a > 127 ? 285 : 0)) if (b & 1) r ^= a;
  return r;
};

/** Rows of squares, true for dark */
export function qr(text: string) {
  const bytes = [...new TextEncoder().encode(text)], byte = (n: number) => n.toString(2).padStart(8, "0");
  if (bytes.length > 134) throw new Error("Too long for a QR code");
  const data = `0100${[bytes.length, ...bytes].map(byte).join("")}0000`.match(/.{8}/g)!.map(b => parseInt(b, 2));
  for (let i = 0; data.length < 136; i++) data.push(i % 2 ? 17 : 236);

  // the extra bytes that let it scan with a smudge on it
  let by = [1];
  for (let i = 0, x = 1; i < 18; i++, x = times(x, 2)) by = [...by, 0].map((n, j) => n ^ times(by[j - 1] ?? 0, x));
  const halves = [data.slice(0, 68), data.slice(68)].map(half => {
    const all = [...half, ...Array<number>(18).fill(0)];
    for (let i = 0; i < 68; i++) { const n = all[i]!; by.forEach((b, j) => { all[i + j]! ^= times(b, n); }); }
    return [...half, ...all.slice(68)];
  });
  const bits = halves[0]!.map((b, i) => byte(b) + byte(halves[1]![i]!)).join("");

  const grid: (boolean | undefined)[][] = Array.from({ length: size }, () => Array(size).fill(undefined));
  const square = (row: number, col: number, reach: number, light: number[]) => {
    for (let r = -reach; r <= reach; r++) for (let c = -reach; c <= reach; c++) if (grid[row + r] && col + c >= 0 && col + c < size) grid[row + r]![col + c] = !light.includes(Math.max(Math.abs(r), Math.abs(c)));
  };
  for (const [row, col] of [[3, 3], [3, size - 4], [size - 4, 3]] as const) square(row, col, 4, [2, 4]);
  square(34, 34, 2, [1]);
  for (let i = 8; i < size - 8; i++) grid[6]![i] = grid[i]![6] = i % 2 === 0;
  grid[size - 8]![8] = true;
  [...format].forEach((bit, i) => {
    const on = bit === "1", near = i < 6 ? i : i < 8 ? i + 1 : i === 8 ? 7 : 14 - i;
    if (i < 8) grid[8]![near] = on; else grid[near]![8] = on;
    if (i < 7) grid[size - 1 - i]![8] = on; else grid[8]![size - 15 + i] = on;
  });

  // up and down in pairs of columns, from the bottom right
  let at = 0;
  for (let col = size - 1, up = true; col > 0; col -= 2, up = !up) {
    if (col === 6) col--;
    for (let i = 0; i < size; i++) for (const c of [col, col - 1]) {
      const r = up ? size - 1 - i : i;
      grid[r]![c] ??= (bits[at++] === "1") !== ((r + c) % 2 === 0);
    }
  }
  return grid as boolean[][];
}

/** The same as an svg, with the white edge it needs to scan */
export const qrSvg = (text: string) => `<svg class="qr" viewBox="-4 -4 ${size + 8} ${size + 8}" role="img" aria-label="QR code"><path fill="#fff" d="M-4-4h${size + 8}v${size + 8}h-${size + 8}z"/><path d="${qr(text).map((row, r) => row.map((on, c) => on ? `M${c} ${r}h1v1h-1z` : "").join("")).join("")}"/></svg>`;
