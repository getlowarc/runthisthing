import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { onLeave } from "./visit.ts";

/** Draws it right away, so the page never shows up empty, and takes it down when you leave */
export function mount(box: HTMLElement, what: ReactNode) {
  const root = createRoot(box);
  flushSync(() => root.render(what));
  onLeave(() => root.unmount());
  return root;
}
