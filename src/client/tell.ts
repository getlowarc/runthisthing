// Shows an error over the page for a bit
import { x } from "./icons.ts";

/** Gives back true if there was an error to show */
export function tell(error: string) {
  if (!error) return false;
  document.querySelector(".toast")?.remove();
  const box = document.createElement("div");
  box.className = "toast";
  box.popover = "manual"; // shows above everything
  box.role = "alert";
  box.innerHTML = `<span></span><button type="button" class="btn btn-icon" aria-label="Close">${x}</button>`;
  box.querySelector("span")!.textContent = error;
  box.querySelector("button")!.onclick = () => box.remove();
  ([...document.querySelectorAll("dialog:modal")].at(-1) ?? document.body).append(box); // you can't click anything outside an open dialog
  box.showPopover();
  setTimeout(() => box.remove(), 8000);
  return true;
}
