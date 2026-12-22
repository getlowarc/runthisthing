import type { Swap } from "../app.ts";
import { $ } from "../page.ts";
import { openAccount } from "./forms.ts";

export default (swap: Swap) => {
  swap({});
  const next = new URLSearchParams(location.search).get("next") ?? "";
  openAccount($("account"), { here: "/account", done: /^\/(?!\/)[\w./%-]*$/.test(next) ? next : "/profile" }); // only pages here, so a link can't send you to another site
};
