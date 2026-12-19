Every game here starts with three files. Make a [new webpage](/program/new/webpage) and you get all of them.

## The canvas

Put this in `index.html`:

```html
<canvas id="game" width="600" height="400"></canvas>
```

![A yellow square standing on grass](cover.svg)

## Draw something

```js
const game = document.getElementById("game").getContext("2d");
game.fillStyle = "gold";
game.fillRect(250, 230, 80, 80);
```

1. Press Run.
2. Change the numbers.
3. Run it again.

Next up is [moving it](moving.md).
