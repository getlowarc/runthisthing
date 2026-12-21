# Blocks guide

Make a program by putting blocks together. Drag them out of the list on the left, then press Run.

This file is only here to help. Change it or delete it whenever you want.

## Events

Blocks only run when they're under an event, like "when it starts" or "every frame". Loose ones don't do anything, unless they're a function.

- "when it starts" runs once.
- "every frame" runs about 60 times a second, so that's where things move.
- Click on your program first so it gets the keys.

## Drawing

The canvas is 400 by 400. `0, 0` is the top left corner, x goes right and y goes down.

Pick your colors before you draw. "fill" and "outline" change everything after them, until you change them again. Click a color to pick a new one.

## Making things move

1. Click Variables, then "Make a variable", and call it `x`.
2. Under "every frame", put "background", then an ellipse.
3. Drop your `x` on the ellipse's x number.
4. Put "change x by 1" at the end.

The background goes first so it covers up the last frame.

## Words

"join" puts two things together, like `Score: ` and your score. Variables can hold words too. Drop a words block where the number goes, or use the "set" block that already has words in it.

## If and repeat

"if" and "repeat while" need something with a yes or no answer, like "mouse is down" or `x > 400`.

"repeat" does everything at once, before anything shows up. To do something a bit at a time, use "every frame".

"count" is a repeat that keeps track of the number it's on. To draw a row of circles, count from 1 to 10 and use `number × 40` for x. "stop this loop" ends a loop early.

## Math

- "round" can also round down or up. Click it to pick. Square root, sin and cos are in there too.
- sin and cos use degrees, so a full circle is 360.
- "remainder" is what's left after dividing. The remainder of 10 ÷ 3 is 1.
- "keep" stops a number from going too low or too high, so your player can't leave the screen.
- "distance" tells you how far apart two points are. If it's small, they're touching.

## Lists

A list holds a lot of things under one name, in order. The first one is item 1. Click Lists, then "Make a list".

- "add" puts something on the end, and "remove" takes one out. The ones after it move up.
- "for each" does something with every item, one after another.

To make 20 dots, add 20 random numbers to a list when it starts. Then use "for each" under "every frame" to draw one at each number.

## Functions

A function is a block you make yourself. Put blocks inside it once, then use it as many times as you want. Click the gear on it to give it inputs.

## Fixing things

"print" shows something in the console. If a block goes wrong, it gets a red outline.

## Getting around

- Drag the background to look around, and pinch or hold Ctrl and scroll to zoom.
- To delete a block, drag it back to the list or press Delete.
- Ctrl and Z undoes.

## Moving on to code

Press Code to see what your blocks turn into. It's PJS, so you can copy it into a PJS program and keep going from there.
