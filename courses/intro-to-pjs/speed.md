![Two Fish](fish/ "split")

Both fish use the same `draw`, but one of them is a lot faster. That's because each one has its own variable for how far it goes every frame:

```js
smallX = smallX + smallSpeed;
```

Giving the speed a name makes it easy to change, and later on your code can change it for you.

## Going the Other Way

A speed can be less than zero. Adding `-3` is the same as subtracting `3`, so the fish goes left. To go up, do the same thing with `y`.

| Change | Which way |
| --- | --- |
| `x + 3` | Right |
| `x - 3` | Left |
| `y + 3` | Down |
| `y - 3` | Up |

Change `x` and `y` at the same time, and it goes at a slant.

## More Than Moving

Any number can change, not only the ones for where something is. This circle grows:

```js
ellipse(200, 200, size, size);
size = size + 1;
```

It works for colors as well. What would you change to make the sky get dark slowly?

## Start the Car

This car isn't going anywhere:

![Stuck Car](stuck/ "split")

It has a speed, and `x` changes every frame. But look at where `x` gets made. Every frame, it goes right back to `60`. Move that line to where it only happens once.

## Try These

1. Make the small fish the slow one.
2. Turn the big fish around. Its tail has to go on the other side.
3. Make a sun that goes down while the sky gets darker.

So far everything moves by itself. Next, you get to move it, in [Follow the Mouse](following.md).
