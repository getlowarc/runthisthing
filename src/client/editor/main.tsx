import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { CodeScreen } from "./CodeScreen.tsx";
import type { Saved } from "./saving.tsx";

declare module "react" {
  interface CSSProperties { [name: `--${string}`]: string }
}

export const openCodeScreen = (box: HTMLElement, name: string, files: Record<string, string>, saved?: Omit<Saved, "files">) => {
  const start = new Map(Object.entries(files));
  createRoot(box).render(<StrictMode><CodeScreen name={name} start={start} saved={saved && { ...saved, files: start }} /></StrictMode>);
};
