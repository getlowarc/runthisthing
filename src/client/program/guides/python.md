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

## What comes with it

Almost everything that normally comes with Python works, like `random`, `math`, `time`, `datetime`, `json`, `re`, `collections`, `itertools`, `dataclasses` and `sqlite3`.

Some bigger packages work too, like `numpy`. Import one and it downloads by itself.

## Finding problems

Errors go in the console, with the file and the line. A loop that never ends won't freeze the page. Press Stop to end it.

## What doesn't work yet

- `turtle`, `pygame` and `tkinter`, so there's no drawing.
- `threading`, `subprocess` and anything else that starts another program.
- Packages that need to open other websites, like `requests`.
