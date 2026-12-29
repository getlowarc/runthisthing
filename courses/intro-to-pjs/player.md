You know enough to make a game now. This unit builds one a piece at a time: somebody to play as, something to catch, and a way to win or lose.

![Basket](catcher/ "split")

## Staying in the Picture

This basket follows the mouse, but it won't go off the sides. That's from `constrain`:

```js
var x = constrain(mouseX, 50, 350);
var x = constrain(number, lowest, highest);
```

It gives back the number you put in, unless it's too low or too high. The basket is `100` wide, so its middle has to stop `50` away from each side.

## Using the Keyboard

Two variables tell you about the keys:

- `keyIsPressed` is `true` while any key is down.
- `keyCode` is which key it was last.

`LEFT`, `RIGHT`, `UP` and `DOWN` are the arrow keys:

```js
if (keyIsPressed && keyCode === LEFT) {
    x = x - 5;
}
```

You need both parts. `keyCode` remembers the last key even after you let go.

There's a `keyPressed` function as well. It works like `mouseClicked`, so it runs once for each press. That's a good one for jumping.

## Mouse or Keys?

Most phones don't have arrow keys. If you want people to be able to play on a phone, use the mouse, since dragging a finger counts as moving it.

## Stop the Robot

Click on this, then use the left and right arrow keys:

![Lost Robot](robot/ "split")

It keeps walking after it gets to the side, and then you've lost your robot. Keep it in the picture. It's `60` wide, and `x` is its middle.

## Try These

1. Make the basket smaller. What else has to change?
2. Let the robot go up and down.
3. Make the robot look the way it's walking.

Now it needs something to do, in [Catching Things](catching.md).
