![Packing List](packing/ "split")

A variable holds one thing. A list holds as many as you want, and they all share one name.

## Making a List

It goes in square brackets, with commas between things:

```js
var bag = ["map", "flashlight", "snacks"];
```

Some people call them arrays. It's the same thing.

## Getting Something Out

Say which one you want by its number. The first one is `0`, not `1`:

| Code | What you get |
| --- | --- |
| `bag[0]` | `map` |
| `bag[1]` | `flashlight` |
| `bag[2]` | `snacks` |
| `bag[3]` | `undefined`, since there's nothing there |
| `bag.length` | `3`, which is how many there are |

So the last one is always one less than the length.

## Changing It

```js
bag.push("rope");
bag[0] = "compass";
```

`push` puts something on the end. The second line swaps the map for a compass.

## All of Them at Once

This is what loops are for. `i` counts through the list, and `bag[i]` is whichever one it's on:

```js
for (var i = 0; i < bag.length; i++) {
    text(bag[i], 60, 110 + i * 40);
}
```

Look at the `y`. It uses `i` too, so each one goes a little lower. And since it goes by `bag.length`, it still works when you add something.

## Fix the Guest List

There are four people on this list:

![Guest List](guests/ "split")

One of them is missing, and there's an `undefined` that wasn't invited. Both mistakes are on the same line. Where should `i` start, and when should it stop?

## Try These

1. Pack three more things.
2. Make a list of numbers, and draw a bar for each one.
3. Pick a random thing with `bag[floor(random(0, bag.length))]`, and write it at the bottom.

What if each thing on the list needs an `x` and a `y`? That's [Things With Parts](objects.md).
