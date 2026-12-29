Click the button a few times, then hold it down.

![Click Counter](counter/ "split")

There are two ways to know about the mouse button, and this uses both of them.

## Holding It Down

`mouseIsPressed` is a variable. It's `true` while the button is down, and `false` the rest of the time. Those two words are the answers to a question, so it goes right in an `if`:

```js
if (mouseIsPressed) {
    fill(200, 150, 0);
}
```

Use that one inside `draw`. It's good for painting, or for a gas pedal.

## Clicking Once

If you count clicks with `mouseIsPressed`, one click counts about ten times, since it asks 60 times a second. This only runs once for each click:

```js
mouseClicked = function() {
    clicks = clicks + 1;
};
```

It goes outside of `draw`, and has its own `{` and `}`.

## On and Off

You can put `true` and `false` in your own variables. `!` means "not", so this flips it to the other one:

```js
isOn = !isOn;
```

It's like `speed = -speed`, but for yes and no.

## Asking Two Things at Once

To know if the mouse is on a button, you have to ask about every side of it. `&&` means "and":

```js
if (mouseX > 150 && mouseX < 250) {
    // it's between 150 and 250
}
```

All of the answers have to be yes. There's also `||`, which means "or", and only needs one yes.

## Fix the Light Switch

This light turns on no matter where you click:

![Light Switch](lamp/ "split")

Make it only work when you click on the switch. It starts at `300, 170`, and it's `50` wide and `80` tall. The left and right sides are done, so what's missing? Try clicking above it.

## Try These

1. Make the counter go up by 10.
2. Make the counter's button only count when you click on it.
3. Add a button that sets the clicks back to 0.

You're ready for the project, [Feed Your Pet](feeding.md).
