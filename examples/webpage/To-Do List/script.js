// querySelector finds the first thing that matches, the same way CSS does
const button = document.querySelector("button");
const box = document.querySelector("input");
const list = document.querySelector("ul");

function add(words) {
  const item = document.createElement("li"); // makes a new one
  item.textContent = words;
  item.onclick = () => item.classList.toggle("done");
  list.append(item); // puts it on the page
  return item;
}

button.onclick = () => {
  if (box.value) add(box.value);
  box.value = "";
};

box.onkeydown = event => {
  if (event.key === "Enter") button.click();
};

add("Feed the fish").classList.add("done");
add("Water the plants");
add("Click one to cross it off");
