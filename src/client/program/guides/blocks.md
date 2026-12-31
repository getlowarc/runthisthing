# Blocks Guide

Version 1.7, updated December 31, 2026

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

- Opacity goes from 0, which you can't see, to 100.
- Red, green and blue go from 0 to 255. Put variables in them to make colors that change.
- An arc is part of an ellipse. 0 is on the right, and it goes clockwise to 360.
- "move to" moves, turns and resizes everything inside it. In there, `0, 0` is the spot you moved to, so a rectangle at `-50, -50` that's 100 wide spins around its middle.

Examples: [Block Shapes], [Colors That Mix], [Block Pinwheel]

## Making Things Move

1. Click Variables, then "Make a variable", and call it `x`.
2. Under "every frame", put "background", then an ellipse.
3. Drop your `x` on the ellipse's x number.
4. Put "change x by 1" at the end.

The background goes first so it covers up the last frame.

Example: [Crawling Snail]

## The Mouse, Keys and Time

- "is down" is for holding something, and the "let go" events run once when you stop.
- "mouse moved" is how far it went since the last frame.
- "timer" counts seconds from when the program started, or from the last "reset timer".

Examples: [Block Paintbrush], [Squishy Button], [Drive a Car], [Stop at Five Seconds]

## Words

"join" puts two things together, like `Score: ` and your score. Variables can hold words too. Drop a words block where the number goes, or use the "set" block that already has words in it.

"length of" counts the letters, "letter 1 of" gets the first one, and "contains" checks if some words are in there. Capital letters count as different ones.

Examples: [Words on Both Sides], [Playing With Words]

## If and Repeat

"if" and "repeat while" need something with a yes or no answer, like "mouse is down" or `x > 400`.

"repeat" does everything at once, before anything shows up. To do something a bit at a time, use "every frame".

"count" is a repeat that keeps track of the number it's on. To draw a row of circles, count from 1 to 10 and use `number × 40` for x. "stop this loop" ends a loop early.

Examples: [Day and Night], [Repeat and Count]

## Math

- "round" can also round down or up. Click it to pick. Square root, sin and cos are in there too.
- sin and cos use degrees, so a full circle is 360.
- "remainder" is what's left after dividing. The remainder of 10 ÷ 3 is 1.
- "keep" stops a number from going too low or too high, so your player can't leave the screen.
- "distance" tells you how far apart two points are. If it's small, they're touching.

Examples: [Math on the Move], [Random Rocks]

## Lists

A list holds a lot of things under one name, in order. The first one is item 1. Click Lists, then "Make a list".

- "add" puts something on the end, and "remove" takes one out. The ones after it move up.
- "for each" does something with every item, one after another.

To make 20 dots, add 20 random numbers to a list when it starts. Then use "for each" under "every frame" to draw one at each number.

Example: [Raindrops in a List]

## Functions

A function is a block you make yourself. Put blocks inside it once, then use it as many times as you want. Click the gear on it to give it inputs.

Example: [A Street of Houses]

## Importing

A program can have more than one blocks file. Make another one, like `player.blocks`, then drag "import" out of Functions in your main file and pick it. It goes anywhere by itself, not under an event.

- Everything in the other file runs too. If both files have "every frame", both run, and the imported one goes first.
- Its functions show up in your Functions list.
- Variables and lists with the same name are shared. Make a `score` in both files, and it's the same score.
- Two files can't both have a function with the same name.

You can import PJS files too, so you can write a function in code and use it as a block. Put this in `player.pjs`, then import it:

```js
function star(x, y) {
    fill(255, 200, 0);
    ellipse(x, y, 20, 20);
}
```

Now "star" is in your Functions list, with an x and a y. If the function returns something, its block goes where a number does. If you rename one in the code, pick its block again.

Examples: [Fish From Another File], [Stars From Code]

## Fixing Things

"print" shows something in the console. If a block goes wrong, it gets a red outline.

## Getting Around

- Drag the background to look around, and pinch or hold Ctrl and scroll to zoom.
- To delete a block, drag it back to the list or press Delete.
- Ctrl and Z undoes.

## Moving on to Code

Press Code to see what your blocks turn into. It's PJS, so you can copy it into a PJS program and keep going from there. If it imports a PJS file, bring that one along.

[A Street of Houses]: https://runthisthing.com/program/c9bc4bddbfb6
[Block Paintbrush]: https://runthisthing.com/program/9719781789aa
[Block Pinwheel]: https://runthisthing.com/program/0900ee3ad23e
[Block Shapes]: https://runthisthing.com/program/42287e6c8606
[Colors That Mix]: https://runthisthing.com/program/88fd6dfb36c5
[Crawling Snail]: https://runthisthing.com/program/d89d9eecaa55
[Day and Night]: https://runthisthing.com/program/a47c873a94f9
[Drive a Car]: https://runthisthing.com/program/c7fecda2cea7
[Fish From Another File]: https://runthisthing.com/program/d5614a4fea18
[Math on the Move]: https://runthisthing.com/program/59037bbde7f5
[Playing With Words]: https://runthisthing.com/program/083f49c5d0cb
[Raindrops in a List]: https://runthisthing.com/program/69ef355bf4a9
[Random Rocks]: https://runthisthing.com/program/9928da95b8f6
[Repeat and Count]: https://runthisthing.com/program/cc0cdb9f44e2
[Squishy Button]: https://runthisthing.com/program/c8078ba2f770
[Stars From Code]: https://runthisthing.com/program/eafa6ba5ac70
[Stop at Five Seconds]: https://runthisthing.com/program/7d3d2ef7226e
[Words on Both Sides]: https://runthisthing.com/program/53840b3b5617
