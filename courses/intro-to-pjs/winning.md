Most games have a few different screens. Click through these:

![Screens](screens/ "split")

## Keeping Track of the Screen

One variable remembers which screen you're on:

```js
var scene = "start";
```

Then `draw` asks what it is, and only draws that one:

```js
if (scene === "start") {
    // the title
} else if (scene === "play") {
    // the game
} else {
    // game over
}
```

To go to another screen, change the variable. The next frame does the rest.

`mouseClicked` can ask about it too, since a click means something different on each screen.

## Ways to Lose

Here are a few you could use:

- **Time runs out.** Start a variable at `600`, and take away `1` every frame. That's 10 seconds.
- **Out of lives.** Start at `3`, and take one away when they miss.
- **They touch something bad.** You already know how to tell when two things touch.

They all end the same way:

```js
if (lives <= 0) {
    scene = "over";
}
```

Use `<=`, not `===`. If two bad things happen in the same frame, it could go right past `0`.

## Playing Again

The first time you play this, it works great. Now play it a second time:

![Fast Clicks](fastclicks/ "split")

It ends right away, and it still has your old score. Going back to `"play"` only changes the screen. All of the other variables stay how they were. Anything that changes during the game has to get set back, so do that when they click to start.

## Try These

1. Give Fast Clicks more time.
2. Say something nice on the last screen if they got more than `30`.
3. Add a `best` variable that remembers the highest score. When should it change?

That's everything. Go [make your own game](game.md).
