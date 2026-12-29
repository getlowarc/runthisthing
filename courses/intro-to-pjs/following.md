Move your mouse over this. On a phone, drag your finger.

![Bee](bee/ "split")

PJS keeps track of where the mouse is, and puts it in two variables:

- `mouseX` is how far it is from the left.
- `mouseY` is how far it is from the top.

You don't make them, and you don't change them. Use them anywhere a number goes. They have to be used inside `draw`, or the bee only looks once and never moves again.

## Only One Way

You don't have to use both. This one slides from side to side, and stays at the same height:

```js
ellipse(mouseX, 300, 50, 50);
```

## Math with the Mouse

`mouseX` is a number like any other, so you can do math with it:

| Code | What it does |
| --- | --- |
| `mouseX + 50` | Stays a little to the right of the mouse |
| `mouseX / 2` | Moves half as far |
| `width - mouseX` | Goes the opposite way |
| `ellipse(200, 200, mouseX, mouseX)` | Grows as you go right |

## Catch It With the Basket

![Loose Basket](loose/ "split")

This basket has two problems. It flies all over the place, and it hangs off the right side of the mouse.

1. Keep it down on the grass, no matter how high the mouse is.
2. Put the mouse in the middle of the basket. It's `100` wide, and a `rect` starts from its left side. So how far over does it need to go?

You'll need this basket again when you make a game.

## Try These

1. Give the bee a friend that does the opposite of whatever it does.
2. Make a face with eyes that look a little toward the mouse. `mouseX / 20` is a good size for a little.
3. Take the `background` out of the bee's `draw`, and you've got a paint program.

Now put it all together in [A Moving Scene](scenery.md).
