/** What a nickname can look like: a color, an effect or both, like "fire glow". How they look is in ui.css */
export const colors = { rainbow: "Rainbow", fire: "Fire", ocean: "Ocean", candy: "Candy", gold: "Gold", neon: "Violet", beta: "Beta", mod: "Mod" };
export const effects = { glow: "Glow", shimmer: "Shimmer" };
export const lookOf = (color: string, effect: string) => `${color} ${effect}`.trim();
export const looks = ["", ...Object.keys(colors)].flatMap(c => ["", ...Object.keys(effects)].map(e => lookOf(c, e)));
export const nickClass = (look: string) => "nick " + look.split(" ").map(word => "nick-" + word).join(" ");

/** Beta testers joined before 2027 in Florida. They're upgraded for good, and only they get the beta color. Only moderators get theirs */
export const isBeta = (joined: number | Date) => +joined < Date.UTC(2027, 0, 1, 5);

/** Every second part is emoji, which keep their own colors */
export const splitEmoji = (text: string) => text.split(/(\p{RGI_Emoji}+)/v);
