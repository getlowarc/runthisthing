import { api } from "./account/account.ts";
import { cardGrid, toCard } from "./cards.ts";
import { $, icon, show } from "./page.ts";

const { data: me } = await api("/me");
show(me, "community");
const problem = document.querySelector("[role=alert]")!;
await cardGrid($("sort"), $("page"), ["Trending", "Recent", "Top"], async (sort, page) => {
  const { data, error } = await api(`/programs?sort=${sort.toLowerCase()}&page=${page}`);
  problem.textContent = error;
  return error ? undefined : { programs: data.programs.map(toCard), more: data.more };
});
if (!problem.textContent && !$("page").querySelector(".card")) {
  $("sort").hidden = true;
  $("page").innerHTML = `<p class="quiet">No programs yet.</p><a class="btn btn-main" href="/program?new"><span>${icon("plus")}New program</span></a>`;
}
