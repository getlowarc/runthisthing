// other files can use anything with export in front
export const faces = "\u2680\u2681\u2682\u2683\u2684\u2685";

export function roll() {
  return Math.floor(Math.random() * 6) + 1;
}
