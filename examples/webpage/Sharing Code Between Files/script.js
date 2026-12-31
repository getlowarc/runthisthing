import { roll, faces } from "./dice.js";

const show = () => {
  const a = roll(), b = roll();
  document.getElementById("dice").textContent = faces[a - 1] + faces[b - 1] + " " + (a + b);
};

document.getElementById("go").onclick = show;
show();
