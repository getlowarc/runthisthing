Catch the apples.

![Apple Catcher](apples/ "split")

## Did They Touch?

You need to know when the apple is in the basket. The easy way is to ask how far apart they are:

```js
if (dist(x, 340, appleX, appleY) < 45) {
    // caught it
}
```

`dist` goes from the middle of one thing to the middle of the other. If they're less than `45` apart, that's close enough to count.

How close should it be? For two circles, add up their widths and cut it in half. Then play it, and change the number until it feels right. Being a little too nice to the player is a lot better than being a little too mean.

## Keeping Score

`score` is a plain old variable. It starts at `0`, goes up when you catch one, and gets drawn every frame:

```js
score = score + 1;
text("Score: " + score, 20, 40);
```

Draw it last, so nothing covers it up.

## Making Another One

There's only one apple in this whole game. When you catch it, or miss it, it goes back to the top at a random `x`:

```js
appleX = random(20, 380);
appleY = -20;
```

It happens in two different places, so it's a function called `newApple`. It starts at `-20` so it falls in from above the picture.

## Fix the Score

Get the star with your mouse, and look at what happens to the score:

![Star Points](stars/ "split")

You should get one point. The problem is that `draw` asks 60 times a second, and the mouse is still touching the star every single time. So the star has to go somewhere else as soon as you get it.

## Try These

1. Make the apples fall faster every time you catch one.
2. Add a rotten apple that takes away a point.
3. Use a list, so there are three apples at once.

You can't lose this yet. That's next, in [Winning and Losing](winning.md).
