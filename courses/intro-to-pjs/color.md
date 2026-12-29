![Traffic Light](light/ "split")

There are two new things in here:

- `background` colors the whole picture.
- `fill` picks the color for the shapes that come after it.

## Mixing Colors

Both of them take three numbers:

```js
background(red, green, blue);
fill(red, green, blue);
```

That's how much of each color to mix in. Each one goes from `0`, which is none, to `255`, which is all of it.

| Numbers | Color |
| --- | --- |
| `255, 0, 0` | Red |
| `0, 255, 0` | Green |
| `0, 0, 255` | Blue |
| `255, 255, 0` | Yellow |
| `255, 255, 255` | White |
| `0, 0, 0` | Black |

Red and green making yellow looks wrong if you're used to paint. Screens mix light, and light works differently.

You don't have to figure out the numbers yourself. Click on a color in the code, and a little square shows up next to it. Point at the square to pick a color, or tap it on a phone.

## Fill Stays On

`fill` is like picking up a marker. Everything you draw is that color until you pick up another one. That's why the traffic light has a `fill` before each circle.

## Fix the Sun

This sun is supposed to be yellow:

![White Sun](sun/ "split")

There's no error, and the color is right. So why is it white?

The computer reads from top to bottom. It draws the sun first, and then it picks up the yellow marker, when there's nothing left to draw. Move the `fill` line above the `ellipse` line.

## Try These

1. Turn off the traffic light's red and yellow by making them dark.
2. Make the sky orange.
3. Take out the `fill` before the last circle. What color do you think it'll be?

Next up is that black line around everything, in [Outlines and Layers](layers.md).
