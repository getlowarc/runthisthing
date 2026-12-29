# A Face That Resizes

Run it, then change `size` on line 3. Try `50`, and then `300`. The head and the eye grow and shrink together, because every number uses `x`, `y` or `size`. Finish the face so all of it does that.

## How It Works

Say the head is `200` wide, and you want an eye `40` to the left of the middle. You could write `x - 40`. That works until the head gets bigger, and then the eye is too close to the middle.

So figure out how much of the head that is. `40 / 200` is `0.2`, and you can use that instead:

```js
x - size * 0.2
```

When `size` is `200`, that's still 40 to the left. When `size` is `100`, it's 20. The eye always lands in the right spot.

Do the same thing for how big it is. An eye that's `30` wide on a `200` head is `size * 0.15`.

## Build It

1. **Add the other eye.** It goes as far to the right as the first one goes to the left.
2. **Add a mouth.** It's below the middle, so think about what to do with `y`.
3. **Add everything else.** Ears, a nose, a hat. If you did a face in the last unit, try turning that one into math.
4. **Test it.** Change `size` to something tiny, and then something huge. If a part gets left behind, it still has a plain number in it.

Thick lines need it too, like `strokeWeight(size * 0.04)`.

## Keep It

Press **Fork** to save it, and share the link in the discussion.
