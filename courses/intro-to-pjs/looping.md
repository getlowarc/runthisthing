Everything so far has been a picture that sits there. This one doesn't.

![Rocket](rocket/ "split")

## Drawing Over and Over

The big new thing is `draw`:

```js
draw = function() {
    // everything in here runs again and again
};
```

The computer runs whatever is between the `{` and the `}` about 60 times every second. Each time is called a frame, like in a cartoon.

The last line in there is what makes the rocket move:

```js
y = y - 2;
```

That says to take what `y` is now, subtract `2`, and make that the new `y`. So every frame, the rocket gets drawn a little higher. There's no `var` this time, since `y` already exists.

You can write it shorter, too. Both of these do the same thing:

```js
y = y - 2;
y -= 2;
```

## What Goes Where

- **Above `draw`** is for things that happen once, like making your variables.
- **Inside `draw`** is for things that happen every frame, like drawing and moving.

If you put `var y = 400;` inside `draw`, the rocket goes back to the bottom every frame and never gets anywhere.

## Clean Up the Trail

This ball is leaving a mess behind it:

![Messy Ball](messy/ "split")

Nothing gets erased by itself. Every ball it ever drew is still there. Move `background` inside `draw`, and put it first. It covers up the old frame before it draws the new one.

## Try These

1. Make the rocket faster, then slower. Try `0.5`.
2. Make it go sideways instead.
3. Put the messy ball back how it was, and use the mess on purpose. What can you draw with it?

Next is [Speed](speed.md).
