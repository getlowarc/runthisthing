/** What a nickname can look like: "#ff0000", or two colors and an effect like "#ff0000 #ffcc00 glow". How they look is in ui.css */
export const effects = { fade: "Two-Tone", glow: "Glow", flow: "Flow", shimmer: "Shimmer", lava: "Lava Lamp", ripple: "Ripple", depth: "3D", typewriter: "Typewriter", glitch: "Glitch", beta: "Beta", mod: "Mod" };
/** These move each letter by itself */
const byLetter = ["glow", "ripple", "depth", "typewriter", "glitch", "beta"];
export const isLook = (look: unknown) => typeof look === "string" && (look === "rainbow" || /^#[\da-f]{6}$/.test(look) || /^(#[\da-f]{6} ){2}/.test(look) && Object.hasOwn(effects, look.slice(16)));
export const effectIn = (look: string) => look[0] === "#" ? look.slice(16) || "color" : look;
/** None for rainbow, which has its own */
export const colorsOf = (look: string) => look.match(/#[\da-f]{6}/g) ?? [];

/** Beta testers joined before 2027 in Florida. They're upgraded for good, and only they get the beta look. Only moderators get theirs */
export const isBeta = (joined: number | Date) => +joined < Date.UTC(2027, 0, 1, 5);

/** Every second part is emoji, which keep their own colors, or each letter with its accents */
export const splitNick = (text: string, look = "") => text.split(byLetter.includes(effectIn(look)) ? /(\p{RGI_Emoji}|\P{M}\p{M}*)/v : /(\p{RGI_Emoji}+)/v);
/** What to draw a nickname with. n is which letter it is, and of is the last one */
export function drawNick(text: string, look: string) {
  const [own, own2] = colorsOf(look), parts = splitNick(text, look);
  return { name: `nick nick-${effectIn(look)}${own ? " nick-own" : ""}`, parts, style: { ...own && { "--own": own, "--own2": own2 ?? own }, "--of": String(Math.max(1, (parts.length - 3) / 2)) } as Record<string, string> };
}
