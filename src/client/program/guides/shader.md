# Shader Guide

Version 1.3, updated December 31, 2026

A shader is a small program that runs on your graphics card. It picks the color of one pixel, and it runs for every pixel at the same time. That's how people make fire, water and 3D scenes out of only math.

It's written in GLSL, the language WebGL 2 uses. This file is only here to help. Change it or delete it whenever you want.

## Your First Color

```glsl
void main() {
    color = vec4(1.0, 0.5, 0.0, 1.0);
}
```

Example: [One Color Everywhere]

`color` is what shows up. The numbers are red, green, blue and opacity, and they go from 0 to 1. The last one doesn't do anything here, so leave it at 1.

Every pixel runs the same code, so this makes all of them orange. To make something, the color has to depend on where the pixel is.

## What You Get

You don't have to set these up. They're already there.

| Name | What it is |
| --- | --- |
| [`gl_FragCoord.xy`][Where Each Pixel Is] | Which pixel this is. `0, 0` is the bottom left corner |
| [`size`][Where Each Pixel Is] | How big the canvas is. It's 400 by 400 |
| [`time`][Breathing Circle] | Seconds since it started |
| [`frame`][Counting Frames in a Shader] | Which frame it's on. This one's a whole number |
| [`mouse`][Flashlight] | `mouse.xy` is where the mouse is, and `mouse.z` is 1 while it's down |

## Drawing a Circle

```glsl
void main() {
    vec2 spot = gl_FragCoord.xy - size / 2.0;
    float edge = length(spot) - 100.0;

    color = vec4(1.0);
    if (edge < 0.0) color = vec4(0.0, 0.47, 1.0, 1.0);
}
```

`spot` is how far this pixel is from the middle. `length` turns that into a distance, so anything closer than 100 is inside the circle.

For a smooth edge, blend the two colors instead of using `if`:

```glsl
color = mix(vec4(0.0, 0.47, 1.0, 1.0), vec4(1.0), smoothstep(-1.0, 1.0, edge));
```

Example: [Sharp and Smooth Circles]

## Making It Move

Put `time` in the math. `sin(time)` goes back and forth between -1 and 1, so `100.0 + sin(time) * 20.0` makes the circle grow and shrink.

To make it follow the mouse, use `mouse.xy` instead of `size / 2.0`.

Examples: [Breathing Circle], [Flashlight]

## Reading Another File

A shader can use what another file drew. Add a `sampler2D` with the same name as the file, and read it with `texture`. This one reads `trail.glsl`:

```glsl
uniform sampler2D trail;

void main() {
    color = texture(trail, gl_FragCoord.xy / size);
}
```

A file that reads itself gets what it drew last frame. That's how you make trails, water and things that grow. This `trail.glsl` remembers where the mouse has been and slowly fades:

```glsl
uniform sampler2D trail;

void main() {
    color = texture(trail, gl_FragCoord.xy / size) * 0.98;
    if (distance(gl_FragCoord.xy, mouse.xy) < 10.0) color = vec4(1.0);
}
```

Example: [Mouse Trail]

- Files that get read draw first, and only the main file shows up on the canvas.
- The file has to be in the same folder as the one reading it.
- Everything starts out as 0, so the first frame reads black.

## Sharing Code

Put functions you use a lot in their own file, and add it at the top of the files that need it:

```glsl
#include "noise.glsl"
```

Example: [Drifting Clouds]

For one in a folder, write the folder too, like `#include "lib/noise.glsl"`. A file you include doesn't need a `main`.

## Handy Functions

- `mix(a, b, 0.5)` is halfway between two things.
- `smoothstep(a, b, x)` goes from 0 to 1 while x goes from a to b.
- `fract(x)` is only the part after the dot. It repeats, so it's good for patterns.
- `length(p)` is how far p is from 0, and `distance(a, b)` is how far apart two spots are.
- `abs`, `min`, `max`, `clamp`, `sin`, `cos`, `atan`, `pow` and `mod` are there too.

Examples: [Repeating Tiles], [Spinning Flower]

## Fixing Things

- Numbers need a dot. `2.0 * time` works, and `2 * time` doesn't.
- To use `frame` in math, write `float(frame)`.
- There's no `print`. To see a number, turn it into a color, like `color = vec4(vec3(x), 1.0);`.
- Mistakes show up in the console with their line.
- A shader that's too much work can make everything slow, or the graphics card stops it. Try fewer loops.
- Each pixel gets 20,000 turns in loops like `while`, and then they stop.

## Files

| File | What it does |
| --- | --- |
| `.glsl` | A shader. One of them is the main file, and that's the one that shows up |
| `.md` | Docs, like this one. They all show up in the Docs tab |

To pick the main file, open a `.glsl` file's menu and choose "Set as Main File".

[Breathing Circle]: https://runthisthing.com/program/c78c44d9aee1
[Counting Frames in a Shader]: https://runthisthing.com/program/111b51c07c78
[Drifting Clouds]: https://runthisthing.com/program/469bd79b905f
[Flashlight]: https://runthisthing.com/program/ac3f1a3f061a
[Mouse Trail]: https://runthisthing.com/program/0c6964ec4a76
[One Color Everywhere]: https://runthisthing.com/program/b3c691a53f08
[Repeating Tiles]: https://runthisthing.com/program/b26ced988e09
[Sharp and Smooth Circles]: https://runthisthing.com/program/5b95294000c0
[Spinning Flower]: https://runthisthing.com/program/4688454fea7b
[Where Each Pixel Is]: https://runthisthing.com/program/df6a42585308
