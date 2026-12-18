import { $, show } from "../page.ts";
import { openAccount } from "./account.ts";

show({});
const next = new URLSearchParams(location.search).get("next") ?? "";
openAccount($("account"), { here: "/account", done: /^\/[a-z]+$/.test(next) ? next : "/profile" }); // only pages here, so a link can't send you to another site
