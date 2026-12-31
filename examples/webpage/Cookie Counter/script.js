// getElementById finds something on the page, so you can change it
const button = document.getElementById("go");
const count = document.getElementById("count");
const plate = document.getElementById("plate");
let cookies = 0;

button.onclick = () => {
  cookies = cookies + 1;
  count.textContent = cookies + (cookies === 1 ? " cookie" : " cookies");
  count.style.color = cookies % 2 ? "chocolate" : "saddlebrown";
  plate.textContent = "\u{1F36A}".repeat(cookies);
};
