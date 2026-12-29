# Make It Snow

There are five snowflakes in this list, and none of them are falling. Make it a real storm. It doesn't have to be snow, either. It could be rain, leaves, or tacos.

If you change what it is, keep the list named `flakes`, and keep an `x` and a `y` in each one. That's how the tasks know where to look.

## Build It

1. **Make a lot more.** Five isn't much of a storm. Go for at least `30`.
2. **Make them fall.** Inside the loop, change `flake.y` a little every frame.
3. **Bring them back.** When one gets to the bottom, put it back at the top. You did this with a fish.
4. **Mix it up.** Real snow doesn't all fall at once. Give each flake its own `speed`, with `random`, when you make it. Then use `flake.speed` to move it.
5. **Give it somewhere to land.** Houses, trees, a mountain. If you made a town in the last unit, bring `drawHouse` over here.

## If Something's Wrong

- **There are more and more of them, and it gets slow.** The loop that fills the list is inside `draw`. It should be above it.
- **They're all in a line.** They all got the same `x`. Use `random` for it.
- **They jump around.** `random` is inside `draw`, so they get new numbers every frame.

## Keep It

Press **Fork** to save it, and share the link in the discussion.
