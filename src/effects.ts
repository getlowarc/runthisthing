/** What a nickname can look like. Their colors are in ui.css */
export const effects = ["rainbow", "fire", "ocean", "candy", "gold", "neon", "shimmer", "beta"];

/** Beta testers joined before 2027 in Florida. They're upgraded for good, and only they get the beta effect */
export const isBeta = (joined: number | Date) => +joined < Date.UTC(2027, 0, 1, 5);

/** Every second part is emoji, which keep their own colors */
export const splitEmoji = (text: string) => text.split(/(\p{RGI_Emoji}+)/v);
