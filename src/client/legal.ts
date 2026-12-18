// Shows one policy at a time, with a list of its parts on the side. Without this script they're all on one page
import type { Swap } from "./app.ts";
import { getMe } from "./page.ts";
import { onLeave } from "./visit.ts";

export default async (swap: Swap) => {
  swap(await getMe());
  const main = document.querySelector<HTMLElement>("main.legal")!;
  const sections = [...main.querySelectorAll<HTMLElement>(".legal-text > section")];
  const tabs = [...main.querySelectorAll<HTMLAnchorElement>(".legal-tabs a")];
  const list = main.querySelector<HTMLElement>(".legal-parts")!;
  main.classList.add("is-tabbed");
  // on phones the list starts closed, so the words come first
  const wide = matchMedia("(min-width: 1100px)");
  const fold = () => { const d = list.querySelector("details"); if (d) d.open = wide.matches; };
  wide.addEventListener("change", fold);

  // every heading gets an address, like #privacy-cookies, so people can link to it
  for (const s of sections) for (const h of s.querySelectorAll("h2")) {
    h.id ||= s.id + "-" + h.textContent!.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  let watch: IntersectionObserver | undefined;
  const open = (id: string, scroll: boolean) => {
    const at = document.getElementById(id);
    const section = sections.find(s => s.contains(at)) ?? sections[0]!;
    for (const s of sections) s.hidden = s !== section && "until-found" as any; // find in page still opens the others
    for (const a of tabs) {
      const here = a.hash === "#" + section.id;
      a.classList.toggle("is-selected", here);
      a.ariaCurrent = here ? "page" : null;
    }
    const heads = [...section.querySelectorAll("h2")];
    list.innerHTML = `<details><summary>On this page</summary><ol>${heads.map(h => `<li><a href="#${h.id}">${h.textContent}</a></li>`).join("")}</ol></details>`;
    fold();
    list.hidden = !heads.length;
    list.querySelector("a")?.setAttribute("aria-current", ""); // until you scroll, it's the first part
    // the part you're reading stays lit up in the list
    watch?.disconnect();
    watch = new IntersectionObserver(seen => {
      const top = seen.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (!top) return;
      for (const a of list.querySelectorAll("a")) a.toggleAttribute("aria-current", a.hash === "#" + top.target.id);
    }, { rootMargin: "0px 0px -70% 0px" });
    for (const h of heads) watch.observe(h);
    // after the browser's own jump, so a whole policy always opens at the top
    if (scroll) requestAnimationFrame(() => at && at !== section ? at.scrollIntoView() : scrollTo(0, 0));
  };

  const fromHash = () => open(decodeURIComponent(location.hash.slice(1)), true);
  if (location.hash) fromHash(); // the page scrolled to the policy, but the tabs above it should show too
  else open("", false);
  addEventListener("hashchange", fromHash);
  // find in page, or a link to a heading, found something in another policy
  const found = (e: Event) => { const s = (e.target as HTMLElement).closest("section"); if (s) open(s.id, false); };
  main.addEventListener("beforematch", found);
  onLeave(() => { removeEventListener("hashchange", fromHash); wide.removeEventListener("change", fold); watch?.disconnect(); });
};
