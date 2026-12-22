/** What a nickname can look like. Their colors are in ui.css */
export const effects = ["rainbow", "fire", "ocean", "candy", "gold", "neon", "shimmer"];

/** Every second part is emoji, which keep their own colors */
export const splitEmoji = (text: string) => text.split(/(\p{RGI_Emoji}+)/v);
