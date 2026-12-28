import { api } from "./account/account.ts";
import { icon } from "./page.ts";
import { send } from "./send.ts";

const words = ["Show Blurry", "Show Clearly", "Cover"];
/** Pictures that might be bad. They start out blocked, then blurry, then clear. Nothing loads until you press the button. from is what to ask the server for */
export function covered(from: string) {
  const box = document.createElement("div");
  box.className = "covered";
  box.innerHTML = `<div class="covered-pics"><span class="covered-pic">${icon("photo")}</span></div><button type="button" class="btn btn-second can-load"><span>${words[0]}</span></button>`;
  const pics = box.querySelector("div")!, button = box.querySelector("button")!;
  let step = 0;
  button.onclick = async () => {
    if (!pics.querySelector("img")) {
      const found = await send(button, () => api(from));
      if (!found) return;
      if (!found.data.length) return void box.remove();
      pics.replaceChildren(...found.data.map((src: string) => {
        const one = document.createElement("span"), img = new Image();
        one.className = "covered-pic";
        one.innerHTML = icon("photo");
        img.alt = "";
        img.src = src;
        one.append(img);
        return one;
      }));
    }
    step = (step + 1) % 3;
    box.dataset.step = String(step);
    button.firstElementChild!.textContent = words[step]!;
  };
  return box;
}
