![Sunset](sunset/ "split")

## Outlines

Shapes get a thin black outline unless you say something else.

| Code | What it does |
| --- | --- |
| `stroke(red, green, blue)` | Picks the outline's color |
| `strokeWeight(thickness)` | Picks how thick the outline is |
| `noStroke()` | No outline |
| `noFill()` | Only the outline, with nothing inside |

They stay on like `fill` does. The sun has `noStroke`, and then `stroke` brings the outline back for the hills.

## Layers

New shapes go on top of old ones, like stickers. The sun comes first in the code, so the hills cover the bottom of it. The background covers everything, so it always goes first.

## Notes in the Code

The gray lines that start with `//` are comments. The computer skips them. They're for people, like you next week, when you've forgotten which `ellipse` is the sun.

## Wake Up the Owl

This owl is supposed to have big yellow eyes:

![Sleepy Owl](owl/ "split")

The code for them is there, but the head is on top of them. Move all of the eye lines under the head, and they show up.

Moving code is a lot easier than typing it again. Select the lines, cut them with Ctrl+X, click where they go, and paste them with Ctrl+V. It's Cmd on a Mac.

## Try These

1. In the sunset, put `background` at the very end. What happens?
2. Make it night, with a white moon and a dark sky.
3. Give the owl a thick outline, but not its eyes.

That's everything you need to [draw a face](face.md).
