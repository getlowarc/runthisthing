// What a program's developers can change about it, in its ... menu. The server uses this too, since people can send it anything
const start = { indent: "", wrap: false, brackets: true, hints: true, rerun: true, console: false };
export type Settings = typeof start;

/** How far code goes in. Empty is the usual for the language */
export const indents = new Map([["", "Automatic"], ["2", "2 spaces"], ["4", "4 spaces"], ["8", "8 spaces"], ["tab", "Tabs"]]);

export function readSettings(got: any): Settings {
  const settings: any = { ...start };
  for (const key in start) if (typeof got?.[key] === typeof settings[key]) settings[key] = got[key];
  if (!indents.has(settings.indent)) settings.indent = "";
  return settings;
}
