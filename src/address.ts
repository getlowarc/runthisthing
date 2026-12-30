// Where programs run: name.runthisthing.dev/program-name. One person's programs can see each other's saved data, but nobody else's
export const slug = (name: string) => name.normalize().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "program";

// names are at least 2 letters, so x is free for programs that aren't saved yet
export const addressOf = (name: string, by = "x", domain = "runthisthing.dev") => `${domain.startsWith("localhost") ? "http" : "https"}://${by.toLowerCase()}.${domain}/${slug(name)}/`;

/** Private programs run at an address of their own, so the owner's other programs can't read them. It's longer than a username can be */
export const privateName = (id: string) => "private-runthisthing-" + id;
export const privateId = (name: string) => /^private-runthisthing-([0-9a-f]+)$/.exec(name)?.[1];

// usernames have to work at the start of a web address
export const nameRule = /^(?!xn--|www$)[A-Za-z0-9][A-Za-z0-9_-]{0,28}[A-Za-z0-9]$/i;

/** Where a lesson is, from what its comments call it */
export const lessonAt = (lesson: string) => "/course/" + lesson.replace(".", "/");
export const profileOf = (name: string) => "/profile/" + encodeURIComponent(name);
