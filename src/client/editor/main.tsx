import { StrictMode } from "react";
import { mount } from "../mount.ts";
import { CodeScreen } from "./CodeScreen.tsx";
import type { Saved } from "./saving.tsx";

declare module "react" {
  interface CSSProperties { [name: `--${string}`]: string }
}

export const openCodeScreen = (box: HTMLElement, name: string, files: Record<string, string>, saved?: Omit<Saved, "files">) => {
  const start = new Map(Object.entries(files));
  mount(box, <StrictMode><CodeScreen name={name} start={start} saved={saved && { ...saved, files: start }} /></StrictMode>);
};
