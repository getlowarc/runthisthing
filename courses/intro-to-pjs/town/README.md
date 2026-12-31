# Build a Town

There's one house so far, and it's kind of plain. Make a town out of it. You'll write each thing one time, and then use it as many times as you want.

## Build It

1. **Finish the house.** Add a roof, a door, and anything else a house should have, inside `drawHouse`.
2. **Make sure all of it moves.** Every number for where something goes needs `x` or `y` in it. If the door stays behind when the house moves, it has a plain number.
3. **Build some more.** Call `drawHouse` until there are at least four.
4. **Plant some trees.** Make another function that takes an `x` and a `y` too. You pick the name, like `drawTree`.
5. **Count the people.** Four people live in every house. Make a function that takes how many houses there are, and returns how many people that is. If you call it `people`, then `people(3)` is `12`. Then use `text` to write it somewhere, like on a sign.

You can put your function right inside `text`. If you have 4 houses:

```js
text("Population: " + people(4), 20, 40);
```

## Testing a Function

Try it with a few different numbers. If `drawHouse(50, 100)` looks right, does `drawHouse(300, 200)`? If `people(3)` is `12`, what about `people(0)`?

## Keep It

Press **Fork** to save it, and share the link in the discussion. Your town needs a name.
