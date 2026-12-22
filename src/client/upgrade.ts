// Upgrade and Tip
import type { Swap } from "./app.ts";
import { getMe } from "./page.ts";
import { tell } from "./tell.ts";

export default async (swap: Swap) => {
  swap(await getMe());
  tell(`Not ready yet. ${location.pathname === "/tip" ? "Tips" : "Upgrades"} open soon.`, "info", { seconds: 0 });
};
