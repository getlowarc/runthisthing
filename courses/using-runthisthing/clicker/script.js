let count = 0;

document.getElementById("add").onclick = () => {
  count = count + 1;
  document.getElementById("count").textContent = count;
};
