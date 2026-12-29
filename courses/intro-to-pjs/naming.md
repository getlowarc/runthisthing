Run this, then change the `200` on the first line to `100`.

![Snowman](snowman/ "split")

The whole snowman moved, and you only changed one number.

## What a Variable Is

A variable is a name for something you want to use again. This one is a number:

```js
var x = 200;
var name = value;
```

- `var` makes a new one.
- The **name** is up to you.
- The **value** is what you put in it.

After that, the computer sees `x` and uses `200`. All three snowballs have `x` for their first number, so they all move together. Without it, you'd have to change every one of them.

You only need `var` once, when you make it. It has to be above the lines that use it.

## Picking a Name

- Use letters and numbers, but don't start with a number.
- No spaces. When you need two words, push them together and capitalize the second one, like `eyeSize`.
- Capitals count. `eyeSize` and `eyesize` are two different names.
- Don't use the name of something PJS already has, like `rect` or `fill`.

Pick names that say what they're for. `eyeSize` still makes sense next week. `thing2` doesn't.

## Find the Ball

This is supposed to have a ball in it:

![No Ball](ball/ "split")

Run it and open the console. It doesn't know what `ballsize` is, even though it looks like it's right there on line 1. Look closely at both of them, and make them match.

## Try These

1. Make a variable called `snowSize`, and use it for the width and height of the bottom snowball.
2. Rename `x` to `snowmanX`. What happens if you miss one?
3. Give the snowman eyes that move with him. They won't both fit at `x`, so what could you do?

That last one takes some math, which is next in [Math with Variables](math.md).
