![Balloons](balloons/ "split")

The things a function needs to know are called parameters. `drawBalloon` has four of them:

```js
var drawBalloon = function(x, y, size, red) {
```

You can have as many as you need, or none at all. `draw` and `mouseClicked` don't have any, so their parentheses are empty.

## The Order Matters

The computer goes by the order, not the names:

```js
drawBalloon(100, 150, 80, 255);
drawBalloon(x, y, size, red);
```

The first number is always `x`, the second is always `y`, and so on. If you mix up the `80` and the `150`, you get a giant balloon at the top.

If you leave one out, the function doesn't have a number for it, and whatever uses it won't show up.

## Use Them for Everything

To make the whole thing grow, all of it has to use `size`, like the face you made:

```js
line(x, y + size / 2, x, y + size * 1.5);
```

That's the string. It starts at the bottom of the balloon no matter how big the balloon is.

## Staying Inside

Parameters only exist inside their function. So does anything you make with `var` in there. Outside of `drawBalloon`, there's no `red`. That's a good thing, since it means every function can use names like `x` without getting in each other's way.

## Untangle the Coins

This makes three coins, and you can only see one:

![Coin Pile](pile/ "split")

`drawCoin` gets told where to go and how big to be, and then it doesn't listen. It has plain numbers where the parameters should be. Fix it, and the coins spread out.

## Try These

1. Add a `green` and a `blue` to the balloons, so they can be any color.
2. Give the coins a dollar sign in the middle that gets bigger along with the coin.
3. Make the balloons float up. Which parameter would change?

These functions all draw something. Some of them give you an answer instead, like in [Getting an Answer Back](answers.md).
