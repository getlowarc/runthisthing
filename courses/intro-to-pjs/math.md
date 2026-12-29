This car has two variables, `x` and `y`. Change them and drive it around.

![Car](car/ "split")

## Doing Math

You can do math anywhere a number goes:

```js
ellipse(x + 40, y + 50, 45, 45);
```

That's the back wheel. It's always 40 to the right of `x` and 50 below `y`, no matter where the car is.

| Code | What it does |
| --- | --- |
| `x + 40` | Adds |
| `x - 40` | Subtracts |
| `x * 2` | Multiplies |
| `x / 2` | Divides |

It multiplies and divides first, like in math class. Use parentheses when you want something else to go first, so `2 + 3 * 4` is `14`, and `(2 + 3) * 4` is `20`.

Doing math with `x` doesn't change it. `x + 40` only uses the answer in that one spot.

## Two You Already Have

PJS makes two variables for you: `width` and `height`. They're how big the whole picture is. So this is always the center:

```js
ellipse(width / 2, height / 2, 50, 50);
```

They have the same names as the patterns in the last unit, but don't mix them up. In `rect(x, y, width, height)`, those words are only holding a place for your own numbers.

## Put the Eyes Back

Somebody moved this monster, and his eyes didn't come with him:

![Lost Eyes](eyes/ "split")

The head uses `x`, but the eyes are stuck at `165` and `235`. When the head was at `200`, one eye was 35 to the left and the other was 35 to the right. Write that with `x`, and then he can go anywhere.

## Try These

1. Give the car a yellow headlight that moves with it.
2. Put the car in the exact center of the picture. Its `x` is the left side, so `width / 2` isn't quite it.
3. Make a variable called `wheelSize`, and use it for both wheels.

Variables can hold more than numbers. Next up is [Words on the Screen](words.md).
