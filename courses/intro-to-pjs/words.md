![My Pet](pet/ "split")

Change `Biscuit` to another name. It shows up in two places, so both of them change.

## Drawing Words

```js
text("Hello!", 40, 180);
text(words, x, y);
```

- The words go in quotes. That's how the computer knows they're words, and not code.
- `x` is where they start on the left.
- `y` is the bottom of the letters. If you put words at `0, 0`, they're above the picture where you can't see them.

`fill` picks the color, and this picks how big they are:

```js
textSize(50);
textSize(size);
```

## Words in a Variable

A variable can hold words too, as long as they're in quotes:

```js
var pet = "Biscuit";
```

When you use it, leave the quotes off. `text(pet, 40, 180)` draws Biscuit.

## Putting Words Together

With numbers, `+` adds. With words, it sticks them together:

```js
pet + " is " + age + " years old."
```

That turns into `Biscuit is 3 years old.` Look at the spaces inside the quotes around `is`. Without them, you get `Biscuitis3`.

## Count the Coins

This should say how many coins you have:

![Coins](coins/ "split")

It says `Coins: coins`. There's no error, because the computer did what it was told. Anything in quotes gets drawn exactly how it's written, even if there's a variable with that name. Take the quotes off the second one.

## Try These

1. Make a variable for your pet's favorite food, and add another sentence.
2. Draw `2 + 2`, and then draw `"2" + "2"`. Why aren't they the same?
3. Center the words. Put this above both of them, and use `width / 2` for their `x`:

```js
textAlign(CENTER, CENTER);
```

Now for the project, [A Face That Resizes](resizing.md).
