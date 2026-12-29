// Checks someone's color presets before they're saved, since the colors go right into the page
const color = /^#[0-9a-f]{6}$/, id = /^[\w-]{1,36}$/, parts = ["main", "second", "accent", "bg", "card"];
export const most = 12; // counting the two that come with the site

/** The same presets with nothing extra in them, or nothing if something's wrong */
export function colorsFrom(text: unknown) {
  if (typeof text !== "string" || text.length > 5000) return;
  try {
    const { on, mine } = JSON.parse(text);
    if (!id.test(on) || !Array.isArray(mine) || mine.length > most - 2) return;
    const side = (s: Record<string, unknown>) => Object.fromEntries(parts.filter(p => p !== "second" || s[p] !== undefined).map(p => { // older ones don't have a secondary
      if (typeof s[p] !== "string" || !color.test(s[p])) throw 0;
      return [p, s[p]];
    }));
    return JSON.stringify({ on, mine: mine.map(p => {
      if (typeof p.id !== "string" || !id.test(p.id) || typeof p.name !== "string" || !p.name.trim() || p.name.length > 30) throw 0;
      return { id: p.id, name: p.name, light: side(p.light), dark: side(p.dark) };
    }) });
  } catch {}
}
