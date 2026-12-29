Run this one and move your mouse around. On a phone, drag your finger.

![Find a Spot](finder/ "run")

Every spot has two numbers. **x** is how far it is from the left, and **y** is how far it is from the top.

Go to the top left corner. Both numbers get close to `0`. Now go to the bottom right, and they both get close to `400`. The whole picture is 400 wide and 400 tall.

## Down Is More

In math class, y usually gets bigger as you go up. Here it gets bigger as you go **down**. Everybody mixes that up at first.

So to move something down, make its y bigger. To move it up, make its y smaller.

## Corners and Middles

The first two numbers of a shape are its x and y, but they don't mean the same spot on every shape:

- `rect` starts from its **top left corner**.
- `ellipse` goes around its **middle**.

That's why `rect(200, 200, 50, 50)` isn't in the center of the picture, but `ellipse(200, 200, 50, 50)` is.

## Put the Ball in the Box

![Ball and Box](window/ "split")

Change the first two numbers of the `ellipse` until the ball is right in the middle of the box.

You can guess, but you can also work it out. The box starts at x `200` and it's `150` wide. Half of `150` is `75`, so the middle is at `200 + 75`. Do the same thing for y.

## Try These

1. Put the ball in the bottom left corner of the box, so it touches both sides.
2. Put a small circle in every corner of the picture. You'll only see part of each one. Why?
3. Move the box so it's in the exact center of the picture.

Everything's been black and white so far. Let's fix that in [Color](color.md).
