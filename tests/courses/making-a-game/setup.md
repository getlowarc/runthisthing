Every game here starts with three files. Make a [new webpage](/program/new/webpage) and you get all of them.

## The Canvas

Put this in `index.html`:

```html
<canvas id="game" width="600" height="400"></canvas>
```

![A yellow square standing on grass](cover.svg)

## Draw Something

```js
const game = document.getElementById("game").getContext("2d");
game.fillStyle = "gold";
game.fillRect(250, 230, 80, 80);
```

![Gold Square](square/ "split")

1. Press Run.
2. Change the numbers.
3. Run it again.

![Bouncing Ball](ball/ "run")

Next up is [moving it](moving.md).
