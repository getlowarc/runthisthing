// Small pieces the program screens share

export const make = (tag: string, className = "", text = "") => Object.assign(document.createElement(tag), { className, textContent: text });
export const link = (text: string, href: string) => Object.assign(document.createElement("a"), { textContent: text, href });
/** A link to someone, with their username after the nickname */
export const person = (name: string, nick: string | undefined, href: string) => {
  const both = document.createDocumentFragment();
  both.append(link(nick || name, href), ...handle(name, nick));
  return both;
};
export const handle = (name: string, nick?: string) => nick && nick !== name ? [" ", make("span", "handle quiet", "@" + name)] : [];

export const button = (text: string, kind: string, onclick: () => void) => {
  const b = Object.assign(document.createElement("button"), { className: "btn can-load " + kind, onclick });
  b.append(make("span", "", text));
  return b;
};
