// TODO: the lessons
import { api } from "./account/account.ts";
import { show } from "./page.ts";

show((await api("/me")).data, "learn");
