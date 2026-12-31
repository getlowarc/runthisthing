/** What a nickname can look like: a color you pick, with or without an effect, like "#ff0000 glow". How they look is in ui.css */
export const effects = { glow: "Glow", shimmer: "Shimmer", pulse: "Pulse", wave: "Wave", sparkle: "Sparkle", glitch: "Glitch", lightning: "Lightning", typewriter: "Typewriter", lava: "Lava Lamp", ripple: "Ripple" };
/** Or one of these, which have their own colors */
export const sets = { rainbow: "Rainbow", fire: "Fire", ocean: "Ocean", candy: "Candy", gold: "Gold", frost: "Frost", beta: "Beta", mod: "Mod" };
export const isLook = (look: unknown) => typeof look === "string" && (Object.hasOwn(sets, look) || /^#[\da-f]{6}( |$)/.test(look) && (look.length === 7 || Object.hasOwn(effects, look.slice(8))));
export const nickClass = (look: string) => "nick nick-" + (look[0] === "#" ? "own" + (look[7] ? " nick-" + look.slice(8) : "") : look);
export const colorOf = (look: string) => look[0] === "#" ? look.slice(0, 7) : "";

/** Beta testers joined before 2027 in Florida. They're upgraded for good, and only they get the beta look. Only moderators get theirs */
export const isBeta = (joined: number | Date) => +joined < Date.UTC(2027, 0, 1, 5);

/** Every second part is emoji, which keep their own colors. For ripple it's every letter, since each one moves */
export const splitNick = (text: string, look = "") => text.split(look.endsWith(" ripple") ? /(\p{RGI_Emoji}|\P{M}\p{M}*)/v : /(\p{RGI_Emoji}+)/v);
