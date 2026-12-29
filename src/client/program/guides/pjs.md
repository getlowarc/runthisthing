# PJS Guide

PJS is JavaScript with drawing built in. You don't need any setup: write `ellipse(200, 200, 100, 100);`, press Run, and there's a circle.

This file is only here to help. Change it or delete it whenever you want.

## The Basics

The canvas starts out 400 by 400 and white. `0, 0` is the top left corner, x goes right and y goes down. Angles are in degrees.

Code outside of a function runs once. `draw` runs over and over, about 60 times a second, so that's where things move:

```js
var x = 0;

draw = function() {
    background(255, 255, 255);
    fill(0, 120, 255);
    ellipse(x, 200, 50, 50);
    x = x + 2;
    if (x > width) {
        x = 0;
    }
};
```

All of normal JavaScript works too, like `let`, arrow functions and classes.

## Files

| File | What it does |
| --- | --- |
| `.pjs` | PJS code. One of them is the main file, and that's the one that runs |
| `.js` | Code too, and you can import it the same way |
| `.txt`, `.json`, `.csv` | Text your program can read with `loadStrings` |
| `.svg` | A picture you can draw with `loadImage` |
| `.md` | Docs, like this one. They all show up in the Docs tab |

- To pick which file runs, open a `.pjs` file's menu and choose "Set as Main File".
- To put a file in a folder, make the folder first or name the file something like `enemies/bat.pjs`.
- You can't add `.png`, `.jpg` or sound files.

## Importing

Put this at the top of a file to use another one:

```js
import "player.pjs";
```

Everything in `player.pjs` works like you wrote it right there, so you can use its functions and variables. Any file can import, not only the main one.

- Names start from the file you're in. From `enemies/bat.pjs`, `import "wings.pjs";` is `enemies/wings.pjs` and `import "../player.pjs";` goes up a folder.
- A file only runs once, even if two files import it.
- Every file shares its names, so two files can't both have a `let speed`.

## Reading a File

`loadStrings` gives you every line of a text file:

```js
var lines = loadStrings("level.txt");
for (var i = 0; i < lines.length; i++) {
    println(lines[i]);
}
```

## Finding Problems

`println` shows things in the console, under your program. Errors go there too, with the file and the line. A loop that never ends stops after about 5 seconds.

## Every Function

### Shapes

```js
background(200, 230, 255);
rect(50, 50, 100, 60);
triangle(200, 50, 170, 110, 230, 110);
line(50, 150, 350, 150);

beginShape();
vertex(50, 200);
vertex(150, 220);
vertex(100, 300);
endShape(CLOSE);
```

| Function | What it does |
| --- | --- |
| `rect(x, y, w, h)` | A rectangle. Add one more number to round the corners |
| `ellipse(x, y, w, h)` | A circle or an oval, from its middle |
| `triangle(x1, y1, x2, y2, x3, y3)` | A triangle |
| `quad(x1, y1, x2, y2, x3, y3, x4, y4)` | A shape with four corners |
| `line(x1, y1, x2, y2)` | A line |
| `point(x, y)` | A dot |
| `arc(x, y, w, h, start, stop)` | Part of an ellipse |
| `bezier(x1, y1, cx1, cy1, cx2, cy2, x2, y2)` | A curve pulled toward two points |
| `curve(x1, y1, x2, y2, x3, y3, x4, y4)` | A curve through the middle two points |
| `beginShape()`, `endShape(CLOSE)` | Start and finish your own shape. Leave out `CLOSE` to keep it open |
| `vertex(x, y)` | A corner of your shape |
| `bezierVertex(cx1, cy1, cx2, cy2, x, y)` | A bezier curve in your shape |
| `curveVertex(x, y)` | A point on a smooth curve in your shape |
| `rectMode(mode)`, `ellipseMode(mode)` | Where x and y are: `CORNER`, `CENTER`, `RADIUS` or `CORNERS` |
| `curveTightness(n)` | How tight `curve` is |
| `bezierPoint(a, b, c, d, t)`, `curvePoint(a, b, c, d, t)` | A spot on the curve. `t` goes from 0 to 1 |
| `bezierTangent(a, b, c, d, t)`, `curveTangent(a, b, c, d, t)` | Which way the curve is going there |

### Color

```js
background(255, 255, 255);
stroke(0, 0, 0);
strokeWeight(5);
fill(255, 0, 0, 128);
rect(50, 50, 100, 100);

var sky = color(120, 200, 255);
noStroke();
fill(lerpColor(sky, color(0, 0, 0), 0.5));
rect(200, 50, 100, 100);
```

Colors are red, green and blue from 0 to 255. A fourth number is how solid it is, and one number by itself is a gray.

| Function | What it does |
| --- | --- |
| `background(r, g, b)` | Covers the whole canvas |
| `fill(r, g, b)`, `noFill()` | The inside of shapes, and text |
| `stroke(r, g, b)`, `noStroke()` | The outline of shapes |
| `strokeWeight(n)` | How thick outlines are |
| `strokeCap(style)` | Ends of lines: `ROUND`, `SQUARE` or `PROJECT` |
| `strokeJoin(style)` | Corners of outlines: `MITER`, `BEVEL` or `ROUND` |
| `color(r, g, b)` | Keeps a color in a variable |
| `red(c)`, `green(c)`, `blue(c)`, `alpha(c)` | The parts of a color |
| `hue(c)`, `saturation(c)`, `brightness(c)` | The other way to split up a color |
| `lerpColor(c1, c2, amount)` | A color between two others. `amount` goes from 0 to 1 |
| `blendColor(c1, c2, mode)` | Mixes two colors, like with `ADD` or `MULTIPLY` |
| `colorMode(mode)` | `RGB`, or `HSB` for hue, saturation and brightness |

### Text

```js
background(255, 255, 255);
fill(0, 0, 0);
textFont(createFont("monospace"), 30);
textAlign(CENTER, CENTER);
text("Hello!", 200, 200);
```

| Function | What it does |
| --- | --- |
| `text(words, x, y)` | Draws text. Add a width and height to keep it in a box |
| `textSize(n)` | How big it is |
| `textAlign(x, y)` | `LEFT`, `CENTER` or `RIGHT`, then `TOP`, `CENTER`, `BOTTOM` or `BASELINE` |
| `textFont(font, size)` | Which font to use |
| `createFont(name, size)`, `loadFont(name)` | Gets a font, like `"monospace"` or `"serif"` |
| `textLeading(n)` | Space between lines |
| `textWidth(words)` | How wide some text is |
| `textAscent()`, `textDescent()` | How far letters go above and below the line |

### Moving and Turning

```js
background(255, 255, 255);
pushMatrix();
translate(200, 200);
rotate(45);
rect(-50, -50, 100, 100);
popMatrix();
```

| Function | What it does |
| --- | --- |
| `translate(x, y)` | Moves where `0, 0` is |
| `rotate(angle)` | Turns everything around `0, 0` |
| `scale(n)` | Makes everything bigger or smaller. Two numbers do x and y |
| `pushMatrix()`, `popMatrix()` | Remembers where things were, then goes back |
| `resetMatrix()` | Undoes all of it |
| `applyMatrix(a, b, c, d, e, f)` | Does it with your own numbers |
| `printMatrix()` | Shows the numbers in the console |
| `pushStyle()`, `popStyle()` | Remembers your colors and modes, then goes back |

### Mouse

```js
draw = function() {
    background(255, 255, 255);
    if (mouseIsPressed) {
        fill(255, 0, 0);
    } else {
        fill(0, 0, 255);
    }
    ellipse(mouseX, mouseY, 40, 40);
};

mouseClicked = function() {
    println(mouseX + ", " + mouseY);
};
```

| Name | What it is |
| --- | --- |
| `mouseX`, `mouseY` | Where the mouse is |
| `pmouseX`, `pmouseY` | Where it was last frame |
| `mouseIsPressed` | `true` while a button is down |
| `mouseButton` | `LEFT`, `CENTER` or `RIGHT` |
| `mouseScroll` | Which way the wheel went, inside `mouseScrolled` |
| `cursor(type)`, `noCursor()` | Changes or hides the mouse: `ARROW`, `HAND`, `CROSS`, `MOVE`, `TEXT` or `WAIT` |

Make any of these functions and they run by themselves: `mouseClicked`, `mousePressed`, `mouseReleased`, `mouseMoved`, `mouseDragged`, `mouseScrolled`, `mouseOver`, `mouseOut`.

### Keyboard

```js
var x = 200;

draw = function() {
    background(255, 255, 255);
    if (keyIsPressed && keyCode === LEFT) {
        x = x - 3;
    }
    if (keyIsPressed && keyCode === RIGHT) {
        x = x + 3;
    }
    rect(x, 200, 40, 40);
};

keyTyped = function() {
    if (key.toString() === "a") {
        println("You typed a");
    }
};
```

| Name | What it is |
| --- | --- |
| `keyIsPressed` | `true` while a key is down |
| `key` | The last key. Use `key.toString()` to compare it with a letter |
| `keyCode` | Its number, for keys like `UP`, `DOWN`, `LEFT`, `RIGHT`, `SHIFT`, `CONTROL`, `ALT`, `ENTER`, `TAB`, `ESC`, `BACKSPACE` and `DELETE` |

These run by themselves too: `keyPressed`, `keyReleased`, `keyTyped`. Click on your program first so it gets the keys.

### Math

```js
println(random(1, 10));
println(dist(0, 0, 30, 40));
println(map(5, 0, 10, 0, 100));
println(sin(90));
```

| Function | What it does |
| --- | --- |
| `random(low, high)` | A random number. It can have decimals |
| `randomSeed(n)` | Gets the same random numbers every time |
| `noise(x)`, `noise(x, y)`, `noise(x, y, z)` | Smooth random numbers from 0 to 1, good for hills and clouds |
| `noiseDetail(n)`, `noiseSeed(n)` | Changes how rough `noise` is, or makes it the same every time |
| `abs(n)` | Without the minus sign |
| `round(n)`, `floor(n)`, `ceil(n)` | Nearest, down or up to a whole number |
| `min(a, b)`, `max(a, b)` | The smaller or bigger one |
| `constrain(n, low, high)` | Keeps a number between two others |
| `map(n, low1, high1, low2, high2)` | Moves a number from one range to another |
| `norm(n, low, high)` | Where a number is in a range, from 0 to 1 |
| `lerp(a, b, amount)` | A number between two others |
| `dist(x1, y1, x2, y2)` | How far apart two points are |
| `mag(x, y)` | How far a point is from `0, 0` |
| `sq(n)`, `sqrt(n)`, `pow(n, power)` | Squares, square roots and powers |
| `exp(n)`, `log(n)` | `e` to a power, and the opposite |
| `sin(a)`, `cos(a)`, `tan(a)` | Trig, in degrees |
| `asin(n)`, `acos(n)`, `atan(n)`, `atan2(y, x)` | Trig backwards. `atan2` gives the angle to a point |
| `degrees(r)`, `radians(d)` | Goes between the two. `angleMode = "radians"` makes everything use radians |

`PI`, `TWO_PI`, `HALF_PI` and `QUARTER_PI` are there too.

### Vectors

```js
var spot = new PVector(100, 100);
var speed = new PVector(2, 1);

draw = function() {
    background(255, 255, 255);
    spot.add(speed);
    ellipse(spot.x, spot.y, 30, 30);
};
```

A `PVector` has an `x`, `y` and `z`. They can do `add`, `sub`, `mult`, `div`, `mag`, `magSq`, `setMag`, `dist`, `dot`, `cross`, `normalize`, `limit`, `heading`, `rotate`, `lerp`, `set`, `get` and `array`.

`PVector.add(a, b)` makes a new one instead of changing `a`, and so do `PVector.sub`, `PVector.mult` and `PVector.div`. `PVector.random2D()` points a random way, and `PVector.fromAngle(a)` and `PVector.angleBetween(a, b)` are for angles.

### Pictures

```js
var pic = createGraphics(100, 100, P2D);
pic.background(255, 200, 0);
pic.ellipse(50, 50, 60, 60);

background(255, 255, 255);
image(pic, 50, 50);
image(pic, 200, 50, 150, 150);
```

| Function | What it does |
| --- | --- |
| `loadImage(file)`, `requestImage(file)` | Gets a picture. It takes a moment, so use it in `draw` |
| `image(pic, x, y, w, h)` | Draws a picture. You can leave out the size |
| `imageMode(mode)` | `CORNER`, `CENTER` or `CORNERS` |
| `tint(r, g, b)`, `noTint()` | Colors pictures |
| `createGraphics(w, h, P2D)` | A canvas you can draw on and use as a picture |
| `createImage(w, h, ARGB)` | An empty picture |
| `get(x, y)` | The color of one pixel |
| `get(x, y, w, h)` | Part of the canvas, as a picture |
| `set(x, y, c)` | Colors one pixel |
| `copy(x, y, w, h, x2, y2, w2, h2)` | Copies part of the canvas somewhere else |
| `blend(x, y, w, h, x2, y2, w2, h2, mode)` | Copies it and mixes the colors |
| `filter(type)` | Changes the whole canvas: `BLUR`, `GRAY`, `INVERT`, `POSTERIZE`, `THRESHOLD`, `ERODE` or `DILATE` |
| `loadPixels()`, `updatePixels()` | Before and after changing `pixels`, with `pixels.getPixel(i)` and `pixels.setPixel(i, c)` |
| `loadShape(file)`, `shape(s, x, y, w, h)`, `shapeMode(mode)` | Another way to draw an `.svg` |

### 3D

```js
size(400, 400, P3D);

draw = function() {
    background(255, 255, 255);
    lights();
    translate(200, 200, 0);
    rotateX(30);
    rotateY(frameCount);
    fill(255, 100, 100);
    box(120);
};
```

| Function | What it does |
| --- | --- |
| `size(w, h, P3D)` | Turns on 3D |
| `box(size)`, `box(w, h, d)` | A box |
| `sphere(r)`, `sphereDetail(n)` | A ball, and how smooth it is |
| `rotateX(a)`, `rotateY(a)`, `rotateZ(a)` | Turns things each way |
| `translate(x, y, z)`, `scale(x, y, z)`, `vertex(x, y, z)` | These take a z in 3D |
| `lights()`, `noLights()` | Normal lights, on or off |
| `ambientLight(r, g, b)` | Light from everywhere |
| `directionalLight(r, g, b, x, y, z)` | Light going one way, like the sun |
| `pointLight(r, g, b, x, y, z)` | Light from a spot, like a bulb |
| `spotLight(r, g, b, x, y, z, nx, ny, nz, angle, focus)` | Light like a flashlight |
| `lightFalloff(a, b, c)`, `lightSpecular(r, g, b)` | How lights fade and shine |
| `ambient(r, g, b)`, `emissive(r, g, b)`, `specular(r, g, b)`, `shininess(n)` | How a shape reacts to light |
| `camera(x, y, z, tx, ty, tz, ux, uy, uz)` | Where you're looking from, what at, and which way is up |
| `beginCamera()`, `endCamera()` | Moves the camera with `translate` and `rotateX` |
| `perspective(angle, shape, near, far)`, `ortho()`, `frustum(l, r, b, t, near, far)` | How far away things look |
| `bezierDetail(n)`, `curveDetail(n)` | How smooth curves are in 3D |
| `normal(x, y, z)` | Which way a shape faces |
| `texture(pic)`, `textureMode(mode)` | Puts a picture on your own shape |
| `modelX(x, y, z)`, `modelY(x, y, z)`, `modelZ(x, y, z)` | Where a point ended up in 3D |
| `screenX(x, y, z)`, `screenY(x, y, z)`, `screenZ(x, y, z)` | Where a point is on the canvas |
| `printCamera()` | Shows the camera's numbers in the console |

### The Program

| Name | What it does |
| --- | --- |
| `size(w, h)` | How big the canvas is |
| `width`, `height` | How big it is now |
| `frameRate(n)` | How many times `draw` runs a second |
| `frameCount` | How many times it's run |
| `noLoop()`, `loop()` | Stops and starts `draw` |
| `redraw()` | Runs `draw` once |
| `exit()` | Stops the program |
| `smooth()`, `noSmooth()` | Smooth or sharp edges |
| `focused` | `true` once someone clicks on your program, and `false` when they click somewhere else. Keys only work while it's `true`, so you can use it to pause a game |
| `millis()` | How long it's been running. 1000 is a second |
| `year()`, `month()`, `day()`, `hour()`, `minute()`, `second()` | The time right now |
| `println(words)`, `print(words)`, `debug(a, b)` | Shows things in the console |

### Words and Lists

| Function | What it does |
| --- | --- |
| `split(words, ",")`, `splitTokens(words, ", ")` | Cuts text into a list |
| `join(list, ", ")` | Puts a list back together |
| `trim(words)` | Takes the spaces off the ends |
| `match(words, pattern)`, `matchAll(words, pattern)` | Finds a pattern in text |
| `nf(n, left, right)` | A number with zeros added, like `007` |
| `nfc(n)`, `nfp(n, left)`, `nfs(n, left)` | With commas, with a plus, or with a space for the plus |
| `str(n)`, `parseInt(words)`, `parseFloat(words)` | Goes between text and numbers |
| `parseBoolean(words)`, `parseByte(n)`, `parseChar(n)` | Other kinds |
| `hex(n)`, `unhex(words)`, `binary(n)`, `unbinary(words)` | Goes between numbers and hex or binary |
| `append(list, thing)`, `shorten(list)` | A new list with one more or one less |
| `concat(a, b)`, `subset(list, start, count)`, `splice(list, thing, i)` | Joins, cuts or adds to lists |
| `sort(list)`, `reverse(list)` | A new list in order, or backwards |
| `arrayCopy(from, to)`, `expand(list)` | Copies a list, or makes it twice as long |
| `loadStrings(file)`, `loadBytes(file)` | Reads a file |
| `new ArrayList()` | A list with `add`, `get`, `set`, `remove` and `size` |
| `new HashMap()` | Keeps things by name with `put`, `get`, `remove` and `containsKey` |

Normal JavaScript lists work too, with `list.push(thing)` and `list.length`.

## What Doesn't Work Yet

- `getImage`, `getSound` and `playSound` are there so old programs still run, but there aren't any built-in pictures or sounds. Pictures show up as gray boxes.
- `save`, `saveFrame`, `saveStrings` and `link` don't do anything, since programs can't open other windows.
- `setup` doesn't run by itself. Put that code at the top of the file instead.
