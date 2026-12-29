# Feed Your Pet

This pet has 5 pieces of food. Right now nobody can feed it, and it never gets hungry. Fix that, and make it look however you want.

## Build It

1. **Write how much food it has.** Use `text` inside `draw`. `food` isn't always a whole number, so `round(food)` makes it look nicer.
2. **Feed it.** `mouseClicked` is at the bottom, and it's empty. Add some food in there.
3. **Make it get hungry.** Take a tiny bit of food away every frame. `draw` runs 60 times a second, so `1` is way too much. Try `0.01`.
4. **Show how it feels.** When there's less than `3` food left, it should look different. It could frown, change color, close its eyes, or all of those.

Draw the parts that never change first. Then use an `if` for the parts that do.

## Testing It

You don't have to sit and wait for it to get hungry. Change `food` on the first line to `1`, and you'll see what it does right away. Change it back when you're done.

## Keep It

Press **Fork** to save it, and share the link in the discussion. What did you name it?
