This fence has eight boards in it, but there's only one `rect` for them in the code.

![Fence](fence/ "split")

## Doing It Again

A `for` loop runs the same code over and over, and changes a number each time:

```js
for (var x = 10; x < 400; x = x + 50) {
    rect(x, 180, 40, 140);
}
```

There are three parts in the parentheses, with semicolons between them:

| Part | What it's for |
| --- | --- |
| `var x = 10` | Where to start |
| `x < 400` | Keep going as long as this is true |
| `x = x + 50` | What to do after each time |

So it draws a board at `10`, then `60`, then `110`, and keeps going until `x` gets to `400`.

This isn't like `draw`. `draw` makes a new frame each time, so you can watch things move. A loop does all of it at once, in the same frame.

## Counting

A lot of the time you want something to happen a certain number of times. Everybody uses `i` for that:

```js
for (var i = 0; i < 5; i++) {
    ellipse(50 + i * 70, 200, 50, 50);
}
```

`i++` is a short way to write `i = i + 1`. It starts at `0`, so it goes `0, 1, 2, 3, 4`. That's five times, even though it never gets to `5`.

## Loops That Never End

If the middle part is always true, the loop never stops. After a few seconds, the program quits and says `This loop ran for too long.` Check that the last part is going the right way. Counting down from `10` doesn't ever get you past `400`.

## Finish the Ladder

Nobody's getting down from here:

![Half a Ladder](ladder/ "split")

The loop stops too early. Which of the three parts decides when it's done? Get the rungs all the way to the bottom.

## Try These

1. Make the fence out of skinny boards that are closer together.
2. Draw ten circles inside of each other, like a target. Start with the biggest one.
3. Put a loop inside of another loop, one for `x` and one for `y`, and fill the whole picture with dots.

Loops are even better with [Lists](lists.md).
