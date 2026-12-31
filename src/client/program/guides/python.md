# Python Guide

Version 1.6, updated December 31, 2026

This is real Python 3.14. You don't need any setup: write `print("Hello!")`, press Run, and it shows up in the console.

This file is only here to help. Change it or delete it whenever you want.

The first run takes a few seconds, because your browser has to download Python.

## The Basics

```python
name = input("What's your name? ")
print("Hi " + name)

for i in range(3):
    print(i)
```

Examples: [Pizza Order], [Rocket Countdown]

`input` waits for you to type in the console and press Enter. `time.sleep(1)` waits a second.

## Files

| File | What it does |
| --- | --- |
| `.py` | Python code. One of them is the main file, and that's the one that runs |
| `.txt`, `.json`, `.csv` | Text your program can read with `open` |
| `.md` | Docs, like this one. They all show up in the Docs tab |

- To pick which file runs, open a `.py` file's menu and choose "Set as Main File".
- To put a file in a folder, make the folder first or name the file something like `enemies/bat.py`.

## Importing

Use another file by its name, without the `.py`:

```python
import player
from enemies.bat import Bat

player.jump()
bat = Bat()
```

Example: [Zoo in Three Files]

Names start from the folder your main file is in.

## Reading a File

```python
with open("level.txt") as file:
    for line in file:
        print(line.strip())
```

Example: [Reading and Writing Files]

Your program can write files too, but they go away when it stops.

## Making Games

Pygame works here. Import it and your game shows up in the program window:

```python
import pygame

pygame.init()
screen = pygame.display.set_mode((400, 400))
clock = pygame.time.Clock()
x = 200

while True:
    for event in pygame.event.get():
        if event.type == pygame.MOUSEBUTTONDOWN:
            x = event.pos[0]

    keys = pygame.key.get_pressed()
    if keys[pygame.K_RIGHT]:
        x += 4
    if keys[pygame.K_LEFT]:
        x -= 4

    screen.fill("navy")
    pygame.draw.circle(screen, "gold", (x, 200), 40)
    pygame.display.flip()
    clock.tick(60)
```

Examples: [Submarine], [Pygame Shapes and Words], [Flying a Picture]

- Click the game first if the keys don't do anything.
- Every game uses pygame's own font, even if you ask for another one like Arial.
- For pictures, add an `.svg` file and load it with `pygame.image.load("player.svg")`. Files like `.png` and `.mp3` don't work.

## Drawing with Turtle

Turtle works too. It's an easy way to start drawing:

```python
import turtle

turtle.speed(5)
turtle.color("green", "gold")
turtle.begin_fill()
for i in range(5):
    turtle.forward(150)
    turtle.right(144)
turtle.end_fill()
turtle.done()
```

Examples: [Turtle Star], [Turtle Spiral]

The window is 600 by 600. Change it with `turtle.setup(800, 500)`. Picture files like `.gif` don't work in it.

## Using SQL

Python comes with SQLite, a small database. You can keep your SQL in its own file:

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript(open("pets.sql").read())

for name, age in db.execute("SELECT name, age FROM pets WHERE age > ?", [3]):
    print(name, age)
```

Example: [Pet Database]

The database starts empty every time.

## What Comes with It

Almost everything that normally comes with Python works, like [`random`][Rolling Dice 1,000 Times], [`math`][Every Outfit], [`time`][Rocket Countdown], [`datetime`][Days Until New Year], [`json`][Cards and JSON], [`re`][Finding Things in Text], [`collections`][Rolling Dice 1,000 Times], [`itertools`][Every Outfit], [`dataclasses`][Cards and JSON] and [`sqlite3`][Pet Database].

Some bigger packages work too, like [`numpy`][Numbers With NumPy]. Import one and it downloads by itself.

## Finding Problems

Errors go in the console, with the file and the line. A loop that never ends won't freeze the page. Press Stop to end it.

## What Doesn't Work Yet

- `tkinter`. Use `pygame` or `turtle` to draw.
- `threading`, `subprocess` and anything else that starts another program.
- Packages that need to open other websites, like `requests`.

[Cards and JSON]: https://runthisthing.com/program/ef06ebaab0c4
[Days Until New Year]: https://runthisthing.com/program/8c46ec8ff082
[Every Outfit]: https://runthisthing.com/program/f44aff6d9ec6
[Finding Things in Text]: https://runthisthing.com/program/b7fcdba4d0f1
[Flying a Picture]: https://runthisthing.com/program/e49e53ade82d
[Numbers With NumPy]: https://runthisthing.com/program/24ccdc4eaf6e
[Pet Database]: https://runthisthing.com/program/a665db126593
[Pizza Order]: https://runthisthing.com/program/80d58f96c210
[Pygame Shapes and Words]: https://runthisthing.com/program/fe87e47742f3
[Reading and Writing Files]: https://runthisthing.com/program/8a483009683c
[Rocket Countdown]: https://runthisthing.com/program/bcbf19dbfd42
[Rolling Dice 1,000 Times]: https://runthisthing.com/program/656ee722b827
[Submarine]: https://runthisthing.com/program/02d8ac3bff4e
[Turtle Spiral]: https://runthisthing.com/program/b13f98d44f4b
[Turtle Star]: https://runthisthing.com/program/d0ccf4edcba0
[Zoo in Three Files]: https://runthisthing.com/program/86716f9fdc6f
