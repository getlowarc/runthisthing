In the last unit, things went off the side and never came back. Watch this fish for a while.

![Lap Fish](laps/ "split")

## Asking a Question

This is the part that brings it back:

```js
if (x > 480) {
    x = -80;
}
```

`if` asks a question. When the answer is yes, it runs what's between the `{` and the `}`. When it's no, it skips that part. Here it asks "is `x` more than `480`?", and it asks again every frame.

Why `480` and not `400`? The fish is wide. At `400`, half of it is still showing.

## Questions You Can Ask

| Code | The question |
| --- | --- |
| `x > 400` | Is it more than 400? |
| `x < 0` | Is it less than 0? |
| `x >= 400` | Is it 400 or more? |
| `x <= 0` | Is it 0 or less? |
| `x === 200` | Is it exactly 200? |
| `x !== 200` | Is it anything but 200? |

Look at the one with three equals signs. A single `=` puts something in a variable, so it can't ask a question too. `===` is the one that asks.

Be careful with `===` and things that move. A ball that goes 3 at a time might skip right over `200`. `>` and `<` are safer.

## Turning Around

To bounce, something has to go the other way when it gets to a side. Remember that a speed less than zero goes left. So flip it:

```js
speed = -speed;
```

If `speed` was `4`, now it's `-4`. Do it again, and it's back to `4`.

## Keep the Ball In

This ball bounces off the right side, and then it leaves:

![Runaway Ball](runaway/ "split")

It only asks about the right side. Add another `if` for the left. The ball is `50` wide, so its edge touches the side when `x` is `25`.

## Try These

1. Make the fish swim lower every time it comes back around.
2. Make the ball go up and down too. It needs a `y`, and a speed for it.
3. Change the ball's color every time it hits a side.

What about when the answer is no? That's [Otherwise](otherwise.md).
