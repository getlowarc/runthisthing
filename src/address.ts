// Where programs run: name.runthisthing.dev/program-name. One person's programs can see each other's saved data, but nobody else's
export const slug = (name: string) => name.normalize().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "program";

// names are at least 2 letters, so x is free for programs that aren't saved yet
export const addressOf = (name: string, by = "x", domain = "runthisthing.dev") => `${domain.startsWith("localhost") ? "http" : "https"}://${by.toLowerCase()}.${domain}/${slug(name)}/`;

// usernames have to work at the start of a web address
export const nameRule = /^(?!xn--|www$)[A-Za-z0-9][A-Za-z0-9_-]{0,28}[A-Za-z0-9]$/i;
