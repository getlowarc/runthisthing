Click to roll the dice.

![Dice](dice/ "split")

## Return

Some functions work something out, and give you the answer. `return` is how they hand it back:

```js
var roll = function(sides) {
    return floor(random(1, sides + 1));
};
```

Then you can use it anywhere a number goes. The answer takes its place:

```js
var total = roll(6) + roll(6);
```

If you want to keep the answer, put it in a variable. Otherwise it's gone.

`return` also ends the function. Nothing after it runs.

## Some You Already Have

PJS comes with a lot of functions that give you answers. These are the ones you'll use the most:

| Code | The answer |
| --- | --- |
| `random(low, high)` | Any number from low up to high |
| `round(number)` | The closest whole number |
| `floor(number)` | The whole number below it |
| `dist(x1, y1, x2, y2)` | How far it is from one spot to another |

`random` gives you numbers like `3.7204`. That's why `roll` uses `floor`, to cut off everything after the dot.

## Yes or No

An answer can be `true` or `false` too. This one says if the mouse is on a circle:

```js
var isOver = function(x, y, size) {
    return dist(mouseX, mouseY, x, y) < size / 2;
};
```

If the mouse is closer to the middle than the edge is, it's on the circle. Now you can write `if (isOver(200, 200, 80))`, and it almost reads like a sentence.

## Find the Middle

`middle` is supposed to give back the number that's halfway between two others:

![In the Middle](middle/ "split")

It says `undefined`, which means nothing came back. It does the math, and then it doesn't tell anybody. Add the word that's missing.

There's a second mistake hiding under the first one. The middle of `10` and `20` is `15`. Remember what goes first, adding or dividing?

## Try These

1. Make the dice have 20 sides.
2. Write a function called `double` that gives back twice what you give it.
3. Use `isOver` to make a circle change color when the mouse is on it.

Time to [build a town](town.md).
