// The list of headings next to long pages, with the part you're reading lit up
const wide = globalThis.matchMedia?.("(min-width: 1100px)");

/** Fills in list, and gives back what stops it. The headings need ids. Smaller ones go under the bigger ones */
export function listParts(list: HTMLElement, heads: HTMLElement[]) {
  const box = document.createElement("details"), items = document.createElement("ol");
  const biggest = heads.map(h => h.tagName).sort()[0];
  const links = heads.map(h => {
    const a = document.createElement("a"), li = document.createElement("li");
    a.href = "#" + h.id;
    a.textContent = h.textContent;
    a.classList.toggle("is-under", h.tagName !== biggest);
    li.append(a);
    items.append(li);
    return a;
  });
  box.innerHTML = "<summary>On this page</summary>";
  box.append(items);
  list.replaceChildren(box);
  list.hidden = !heads.length;

  // on phones the list starts closed, so the words come first
  const fold = () => { box.open = wide.matches; };
  const light = () => {
    const line = innerHeight * .3, top = (h: HTMLElement) => h.getBoundingClientRect().top;
    let on = Math.max(0, heads.findLastIndex(h => top(h) < line));
    // the last few can't get up to the line, so go by which one you picked
    const picked = links.findIndex(a => a.hash === location.hash);
    if (picked > on && scrollY + innerHeight >= document.documentElement.scrollHeight - 2) on = picked;
    if (links[on]?.ariaCurrent) return;
    for (const a of links) a.ariaCurrent = a === links[on] ? "true" : null;
    const a = links[on]?.getBoundingClientRect(), all = list.getBoundingClientRect();
    if (a && wide.matches) list.scrollTop += Math.min(0, a.top - all.top - 40) + Math.max(0, a.bottom - all.bottom + 40);
  };
  const watch = new IntersectionObserver(light, { rootMargin: "1000000px 0px -70% 0px" }); // only when one goes past the line
  for (const h of heads) watch.observe(h);
  wide.addEventListener("change", fold);
  addEventListener("hashchange", light);
  fold();
  light();
  return () => {
    watch.disconnect();
    wide.removeEventListener("change", fold);
    removeEventListener("hashchange", light);
  };
}
