# Python guide

This is real Python 3.14. You don't need any setup: write `print("Hello!")`, press Run, and it shows up in the console.

This file is only here to help. Change it or delete it whenever you want.

The first run takes a few seconds, because your browser has to download Python.

## The basics

```python
name = input("What's your name? ")
print("Hi " + name)

for i in range(3):
    print(i)
```

`input` waits for you to type in the console and press Enter. `time.sleep(1)` waits a second.

## Files

| File | What it does |
| --- | --- |
| `.py` | Python code. One of them is the main file, and that's the one that runs |
| `.txt`, `.json`, `.csv` | Text your program can read with `open` |
| `.md` | Docs, like this one. They all show up in the Docs tab |

- To pick which file runs, open a `.py` file's menu and choose "Set as main file".
- To put a file in a folder, make the folder first or name the file something like `enemies/bat.py`.

## Importing

Use another file by its name, without the `.py`:

```python
import player
from enemies.bat import Bat

player.jump()
bat = Bat()
```

Names start from the folder your main file is in.

## Reading a file

```python
with open("level.txt") as file:
    for line in file:
        print(line.strip())
```

Your program can write files too, but they go away when it stops.

## Making games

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

- Click the game first if the keys don't do anything.
- Every game uses pygame's own font, even if you ask for another one like Arial.
- For pictures, add an `.svg` file and load it with `pygame.image.load("player.svg")`. Files like `.png` and `.mp3` don't work.

## Drawing with turtle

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

The database starts empty every time.

## What comes with it

Almost everything that normally comes with Python works, like `random`, `math`, `time`, `datetime`, `json`, `re`, `collections`, `itertools`, `dataclasses` and `sqlite3`.

Some bigger packages work too, like `numpy`. Import one and it downloads by itself.

## Finding problems

Errors go in the console, with the file and the line. A loop that never ends won't freeze the page. Press Stop to end it.

## What doesn't work yet

- `tkinter`. Use `pygame` or `turtle` to draw.
- `threading`, `subprocess` and anything else that starts another program.
- Packages that need to open other websites, like `requests`.
