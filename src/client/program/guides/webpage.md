# Webpage Guide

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

| Tag | What it is |
| --- | --- |
| `<h1>` to `<h6>` | Headings, from big to small |
| `<p>` | A paragraph |
| `<b>`, `<i>` | Bold and italic |
| `<br>` | Starts a new line |
| `<a href="about.html">` | A link |
| `<img src="pic.svg" alt="A cat">` | A picture. `alt` is for people who can't see it |
| `<ul>`, `<ol>`, `<li>` | Lists with dots or numbers, and the things in them |
| `<table>`, `<tr>`, `<th>`, `<td>` | A table, its rows, its headings and its boxes |
| `<button>` | A button |
| `<input>`, `<textarea>` | A place to type |
| `<select>`, `<option>` | A menu, and its choices |
| `<label>` | The name of an input |
| `<div>`, `<span>` | Plain boxes for grouping things. `<span>` stays in the line |
| `<canvas>` | A place to draw with code |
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

`body` is a tag, `#go` is an `id` and `.card` is a `class`.

| Property | What it changes |
| --- | --- |
| `color`, `background` | The text, and what's behind it |
| `font-size`, `font-family`, `font-weight` | The letters |
| `width`, `height` | How big it is |
| `margin`, `padding` | Space outside, and space inside |
| `border`, `border-radius` | The edge, and round corners |
| `text-align` | `left`, `center` or `right` |
| `display: flex`, `gap` | Puts things side by side, with space between |
| `position`, `left`, `top` | Puts something in an exact spot |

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

The page needs this line to use it. Keep it at the end, so everything else is there first:

```html
<script src="script.js"></script>
```

| Code | What it does |
| --- | --- |
| `document.getElementById("go")` | Finds something by its `id` |
| `document.querySelector(".card")` | Finds the first thing that matches some CSS |
| `thing.textContent = "Hi"` | Changes its words |
| `thing.style.color = "red"` | Changes how it looks |
| `thing.classList.add("card")` | Gives it a class |
| `document.createElement("p")`, `box.append(thing)` | Makes something new, and puts it on the page |
| `thing.onclick`, `input.oninput` | Runs when you click it, or type in it |
| `addEventListener("keydown", e => console.log(e.key))` | Runs when you press a key |
| `setTimeout(go, 1000)`, `setInterval(go, 1000)` | Runs `go` in a second, or every second |
| `localStorage.score = 5` | Saves something in that person's browser |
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

- Types get taken out before your code runs. Nothing checks them, so a wrong one won't stop your program.
- You can import it with `./player.ts` or just `./player`.
- `namespace` and `.tsx` files don't work. Use `import` and `export` instead of `namespace`.

## Reading a File

```js
fetch("data.json")
  .then(file => file.json())
  .then(data => console.log(data));
```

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

In `game.lua`, `show("Hi!")` puts words on the page and `print` goes to the console.

## Libraries

You can use code from jsDelivr, unpkg, cdnjs and a few other sites like them:

```html
<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js"></script>
```

Programs can't load things from most other sites. The console tells you when something gets blocked.

## Finding Problems

`console.log` shows things in the console, under your program. Errors go there too, with the file and the line. A loop that never ends won't freeze the page: press Stop to end it. In Safari and on phones, it stops after about 5 seconds.
