# Webpage Guide

Version 1.6, updated December 31, 2026

A webpage is made of three things: HTML is what's on the page, CSS is how it looks, and JavaScript is what it does.

This file is only here to help. Change it or delete it whenever you want.

## Files

| File | What it does |
| --- | --- |
| `.html` | A page. `index.html` is the one that runs, unless you pick another |
| `.css` | Colors, sizes and where things go |
| `.js` | Code |
| `.ts` | Code with types. See TypeScript below |
| `.json`, `.txt` | Data your code can read |
| `.svg` | A picture |
| `.md` | Docs, like this one. They all show up in the Docs tab |

- To pick which page runs, open an `.html` file's menu and choose "Set as Main File".
- To put a file in a folder, make the folder first or name the file something like `pages/about.html`.
- You can't add `.png`, `.jpg` or sound files.

## HTML

Things on a page go inside tags. Most of them have a start and an end:

```html
<h1>My page</h1>
<p>Some words, and <b>bold ones</b>.</p>
<ul>
  <li>First</li>
  <li>Second</li>
</ul>
<button id="go">Press me</button>
```

Examples: [A Page About Otters], [Lists and Tables]

| Tag | What it is |
| --- | --- |
| [`<h1>`][A Page About Otters] to [`<h6>`][A Page About Otters] | Headings, from big to small |
| [`<p>`][A Page About Otters] | A paragraph |
| [`<b>`][A Page About Otters], [`<i>`][A Page About Otters] | Bold and italic |
| [`<br>`][A Page About Otters] | Starts a new line |
| [`<a href="about.html">`][A Page About Otters] | A link |
| [`<img src="pic.svg" alt="A cat">`][A Picture of a Fox] | A picture. `alt` is for people who can't see it |
| [`<ul>`][Lists and Tables], [`<ol>`][Lists and Tables], [`<li>`][Lists and Tables] | Lists with dots or numbers, and the things in them |
| [`<table>`][Lists and Tables], [`<tr>`][Lists and Tables], [`<th>`][Lists and Tables], [`<td>`][Lists and Tables] | A table, its rows, its headings and its boxes |
| [`<button>`][Cookie Counter] | A button |
| [`<input>`][Build a Robot], [`<textarea>`][Build a Robot] | A place to type |
| [`<select>`][Build a Robot], [`<option>`][Build a Robot] | A menu, and its choices |
| [`<label>`][Build a Robot] | The name of an input |
| [`<div>`][Side by Side], [`<span>`][Side by Side] | Plain boxes for grouping things. `<span>` stays in the line |
| [`<canvas>`][Bouncing on a Canvas] | A place to draw with code |
| `<!-- words -->` | A note that doesn't show up |

Give something an `id` so your code can find it, or a `class` so CSS can style a bunch of things at once.

## CSS

This goes in `style.css`. Each part says what to style, then how:

```css
body {
  font-family: sans-serif;
  background: lightblue;
}

#go {
  color: white;
  background: green;
}

.card {
  padding: 10px;
  border-radius: 8px;
}
```

Examples: [Tags, IDs and Classes], [Side by Side]

`body` is a tag, `#go` is an `id` and `.card` is a `class`.

| Property | What it changes |
| --- | --- |
| [`color`][Tags, IDs and Classes], [`background`][Tags, IDs and Classes] | The text, and what's behind it |
| [`font-size`][Tags, IDs and Classes], [`font-family`][Tags, IDs and Classes], [`font-weight`][Tags, IDs and Classes] | The letters |
| [`width`][A Picture of a Fox], [`height`][Rocket Launch] | How big it is |
| [`margin`][Side by Side], [`padding`][Side by Side] | Space outside, and space inside |
| [`border`][Tags, IDs and Classes], [`border-radius`][Tags, IDs and Classes] | The edge, and round corners |
| [`text-align`][Tags, IDs and Classes] | `left`, `center` or `right` |
| [`display: flex`][Side by Side], [`gap`][Side by Side] | Puts things side by side, with space between |
| [`position`][Exact Spots], [`left`][Exact Spots], [`top`][Exact Spots] | Puts something in an exact spot |

The page needs this line to use the file:

```html
<link rel="stylesheet" href="style.css">
```

## JavaScript

This goes in `script.js`. Here's the button from before:

```js
const button = document.getElementById("go");
let presses = 0;

button.onclick = () => {
  presses = presses + 1;
  button.textContent = "Pressed " + presses;
};
```

Examples: [Cookie Counter], [To-Do List]

The page needs this line to use it. Keep it at the end, so everything else is there first:

```html
<script src="script.js"></script>
```

| Code | What it does |
| --- | --- |
| [`document.getElementById("go")`][Cookie Counter] | Finds something by its `id` |
| [`document.querySelector(".card")`][To-Do List] | Finds the first thing that matches some CSS |
| [`thing.textContent = "Hi"`][Cookie Counter] | Changes its words |
| `thing.style.color = "red"` | Changes how it looks |
| [`thing.classList.add("card")`][Press Any Key] | Gives it a class |
| [`document.createElement("p")`][To-Do List], [`box.append(thing)`][To-Do List] | Makes something new, and puts it on the page |
| [`thing.onclick`][Cookie Counter], [`input.oninput`][Build a Robot] | Runs when you click it, or type in it |
| [`addEventListener("keydown", e => console.log(e.key))`][Press Any Key] | Runs when you press a key |
| [`setTimeout(go, 1000)`][High Score], [`setInterval(go, 1000)`][Rocket Launch] | Runs `go` in a second, or every second |
| [`localStorage.score = 5`][High Score] | Saves something in that person's browser |
| `console.log("Hi")` | Shows something in the console |

## Drawing

For a game, put a canvas on the page:

```html
<canvas id="game" width="400" height="400"></canvas>
```

Then draw on it over and over:

```js
const pen = document.getElementById("game").getContext("2d");
let x = 0;

function draw() {
  pen.clearRect(0, 0, 400, 400);
  pen.fillStyle = "blue";
  pen.fillRect(x, 180, 40, 40);
  x = (x + 2) % 400;
  requestAnimationFrame(draw);
}
draw();
```

Example: [Bouncing on a Canvas]

If the canvas is the only thing on the page, your program is the same size as it.

## Importing

JavaScript files can use each other. Add `type="module"` to the script:

```html
<script type="module" src="script.js"></script>
```

Use `export` on what you want to share, like in `player.js`:

```js
export const speed = 5;
export function jump() {
  console.log("Jump!");
}
```

Then any other file can import it:

```js
import { speed, jump } from "./player.js";

jump();
console.log(speed);
```

Example: [Sharing Code Between Files]

The `./` means the same folder, and `../` goes up one. Things you don't export stay in their own file.

CSS files can do it too. This goes at the very top:

```css
@import "colors.css";
```

## TypeScript

TypeScript is JavaScript where you can say what kind of thing something is. Put it in a `.ts` file and use it the same way:

```html
<script type="module" src="game.ts"></script>
```

```ts
interface Player {
  name: string;
  score: number;
}

function win(player: Player, points = 1) {
  player.score += points;
  console.log(player.name + " has " + player.score);
}

win({ name: "Sam", score: 0 });
```

Example: [Race With Types]

- Types get taken out before your code runs. Nothing checks them, so a wrong one won't stop your program.
- You can import it with `./player.ts` or just `./player`.
- `namespace` and `.tsx` files don't work. Use `import` and `export` instead of `namespace`.

## Reading a File

```js
fetch("data.json")
  .then(file => file.json())
  .then(data => console.log(data));
```

Example: [Planets From a File]

Use `file.text()` for anything that isn't JSON.

## Using SQL

SQLite is a small database that can run on your page. You can keep your SQL in its own file:

```js
import start from "https://cdn.jsdelivr.net/npm/@sqlite.org/sqlite-wasm@3.55.0-build1/dist/index.mjs";

const sqlite = await start();
const db = new sqlite.oo1.DB();
db.exec(await (await fetch("pets.sql")).text());

const pets = db.selectObjects("SELECT name, age FROM pets WHERE age > ?", [3]);
console.log(pets);
```

Example: [A Database on a Page]

The script needs `type="module"`. The database starts empty every time.

## Using Lua

Your page can run Lua too. Keep it in its own file, like `game.lua`:

```html
<script src="https://cdn.jsdelivr.net/npm/wasmoon@1.16.0/dist/index.js"></script>
<script type="module">
  const lua = await new wasmoon.LuaFactory().createEngine();
  lua.global.set("show", text => document.body.append(text));
  await lua.doString(await (await fetch("game.lua")).text());
</script>
```

Example: [Lua on a Page]

In `game.lua`, `show("Hi!")` puts words on the page and `print` goes to the console.

## Libraries

You can use code from jsDelivr, unpkg, cdnjs and a few other sites like them:

```html
<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js"></script>
```

Example: [Three.js Donut]

Programs can't load things from most other sites. The console tells you when something gets blocked.

## Finding Problems

`console.log` shows things in the console, under your program. Errors go there too, with the file and the line. A loop that never ends won't freeze the page: press Stop to end it. In Safari and on phones, it stops after about 5 seconds.

[A Database on a Page]: https://runthisthing.com/program/6bba5c44b322
[A Page About Otters]: https://runthisthing.com/program/b40643c8f4ac
[A Picture of a Fox]: https://runthisthing.com/program/573b255f89a0
[Bouncing on a Canvas]: https://runthisthing.com/program/760508cfff4a
[Build a Robot]: https://runthisthing.com/program/0a54acb669ae
[Cookie Counter]: https://runthisthing.com/program/70cc40419671
[Exact Spots]: https://runthisthing.com/program/42e3852e58f8
[High Score]: https://runthisthing.com/program/f356f9eb374e
[Lists and Tables]: https://runthisthing.com/program/ef91e0a2c4d4
[Lua on a Page]: https://runthisthing.com/program/4a701faa604d
[Planets From a File]: https://runthisthing.com/program/84c1d809f4c9
[Press Any Key]: https://runthisthing.com/program/bbab5f4b1b0c
[Race With Types]: https://runthisthing.com/program/4e6f97b367da
[Rocket Launch]: https://runthisthing.com/program/269ddbff8c81
[Sharing Code Between Files]: https://runthisthing.com/program/222a981facc8
[Side by Side]: https://runthisthing.com/program/1325cd59c4e9
[Tags, IDs and Classes]: https://runthisthing.com/program/1717f30b5d7b
[Three.js Donut]: https://runthisthing.com/program/2cf9f2ccaeec
[To-Do List]: https://runthisthing.com/program/036a38d1a144
