Move the mouse from one side to the other.

![Day and Night](sky/ "split")

## One or the Other

`else` is what to do when the answer is no:

```js
if (mouseX < 200) {
    // it's night
} else {
    // it's day
}
```

It always does one of them, and never both.

## More Than Two

Put an `else if` in the middle when there are more choices:

```js
if (score > 90) {
    text("Amazing!", 100, 200);
} else if (score > 50) {
    text("Not bad!", 100, 200);
} else {
    text("Try again!", 100, 200);
}
```

It goes from the top to the bottom, and stops at the first yes. If the score is `95`, it says `Amazing!` and never even looks at the others. You can have as many as you want in there.

Only `if` and `else if` get a question. `else` is for everything that's left, so it doesn't need one.

## Fix the Weather

It's 95 degrees out, and this says it's warm. It's supposed to say it's hot.

![Weather](weather/ "split")

Is `95` more than `60`? Yes, so it stops right there. The one for hot never gets a turn. Which question should go first?

When you think you've got it, change `temp` to `70` and to `30`, and make sure those are still right.

## Try These

1. Give the sky a sunset for when the mouse is near the middle.
2. Add `Freezing` to the weather, for anything under `32`.
3. Change the background along with the word, so hot is orange and cold is blue.

Next up is [Clicks](clicks.md).
