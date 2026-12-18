// TODO before launch: the LLC's name, the registered DMCA agent's name and address under Copyright, and a lawyer's read
import { api } from "./account/account.ts";
import { show } from "./page.ts";

show((await api("/me")).data);
