This is a whole program. It's three lines long. Run it.

![House](house/ "split")

Each line draws one shape. The triangle is the roof, the big rectangle is the house, and the small one is the door.

## What a Line Says

Here's the door, and then what each number is for:

```js
rect(180, 250, 40, 80);
rect(x, y, width, height);
```

The second line is only the pattern. Put a number where each word is.

- `rect` is what to draw. It's short for rectangle.
- `x` and `y` are where it goes. `x` is how far from the left, and `y` is how far from the top.
- `width` and `height` are how big it is. So the door is `40` wide and `80` tall.
- The parentheses go around the numbers, with commas between them.
- The semicolon at the end means that line is done.

The spelling has to be exact, and so do the capitals. `Rect` doesn't work.

## Circles

`ellipse` draws circles and ovals. It has the same pattern as `rect`:

```js
ellipse(210, 290, 10, 10);
ellipse(x, y, width, height);
```

Type the first line at the end of the program, and the door gets a doorknob. When the width and height are the same, it's a circle. When they aren't, it's an oval.

## Triangles

A triangle needs a spot for each of its three corners. That's an `x` and a `y` for each one, so it takes six numbers:

```js
triangle(80, 180, 200, 80, 320, 180);
triangle(x1, y1, x2, y2, x3, y3);
```

On the roof, that's the left corner, the top, and then the right corner.

## Try These

1. Make the door wider.
2. Turn the doorknob into an oval.
3. Give the house a window with one more `rect`. You'll have to guess where it goes. Keep changing the first two numbers until it's somewhere good.

If the picture disappears, something's probably spelled wrong or missing. Check the console, or go back to [When Something Breaks](/course/using-runthisthing/broken).

Tired of guessing where things go? That's next, in [Where Things Go](places.md).
