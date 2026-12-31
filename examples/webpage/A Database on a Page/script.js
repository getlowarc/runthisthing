import start from "https://cdn.jsdelivr.net/npm/@sqlite.org/sqlite-wasm@3.55.0-build1/dist/index.mjs";

const sqlite = await start();
const db = new sqlite.oo1.DB();
db.exec(await (await fetch("pets.sql")).text());

const age = document.getElementById("age");
const list = document.getElementById("pets");

function show() {
  // the ? gets filled in with what's in the list after it
  const pets = db.selectObjects("SELECT name, age FROM pets WHERE age > ? ORDER BY age", [Number(age.value)]);
  list.replaceChildren(...pets.map(pet => {
    const item = document.createElement("li");
    item.textContent = pet.name + " is " + pet.age;
    return item;
  }));
}

age.oninput = show;
show();
