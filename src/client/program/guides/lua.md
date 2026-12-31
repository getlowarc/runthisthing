# Lua Guide

Version 1.2, updated December 31, 2026

This is real Lua 5.4. You don't need any setup: write `print("Hello!")`, press Run, and it shows up in the console.

This file is only here to help. Change it or delete it whenever you want.

## The Basics

```lua
io.write("What's your name? ")
local name = io.read()
print("Hi " .. name)

for i = 1, 3 do
  print(i)
end
```

Example: [Adding Machine]

`io.read` waits for you to type in the console and press Enter. `io.read("n")` gives you a number.

## Files

| File | What it does |
| --- | --- |
| `.lua` | Lua code. One of them is the main file, and that's the one that runs |
| `conf.lua` | Picks your game's size. See below |
| `.txt`, `.json`, `.csv` | Text your program can read with `io.open` |
| `.md` | Docs, like this one. They all show up in the Docs tab |

- To pick which file runs, open a `.lua` file's menu and choose "Set as Main File".
- To put a file in a folder, make the folder first or name the file something like `enemies/bat.lua`.

## Using Other Files

Use another file by its name, without the `.lua`. Put a `.` between folders:

```lua
local player = require("player")
local Bat = require("enemies.bat")
```

The other file has to `return` what it wants to share:

```lua
local player = { x = 0 }

function player.jump()
  print("Jump!")
end

return player
```

Example: [Party in Three Files]

Names start from the folder your main file is in.

## Reading a File

```lua
for line in io.lines("level.txt") do
  print(line)
end
```

Example: [Reading a Treasure Map]

## Making Games

LÖVE's way of making games works here. Write these and your game shows up in the program window:

```lua
function love.load()
  x = 400
end

function love.update(dt)
  if love.keyboard.isDown("right") then
    x = x + 200 * dt
  end
  if love.keyboard.isDown("left") then
    x = x - 200 * dt
  end
end

function love.draw()
  love.graphics.setColor(1, 0.8, 0)
  love.graphics.circle("fill", x, 300, 40)
end

function love.mousepressed(mx, my, button)
  x = mx
end
```

Examples: [LÖVE Keys], [LÖVE Mouse]

- Colors go from 0 to 1, like `setColor(1, 0, 0)` for red.
- `dt` is how many seconds since the last frame, so things move at the same speed everywhere.
- Click the game first if the keys don't do anything.
- The game is 800 by 600. To change it, make a `conf.lua`:

```lua
function love.conf(t)
  t.window.width = 400
  t.window.height = 400
end
```

| Part | What works |
| --- | --- |
| `love.graphics` | [`rectangle`][LÖVE Shapes], [`circle`][LÖVE Shapes], [`ellipse`][LÖVE Shapes], [`arc`][LÖVE Shapes], [`line`][LÖVE Shapes], [`polygon`][LÖVE Shapes], [`points`][LÖVE Shapes], [`print`][LÖVE Words], [`printf`][LÖVE Words], [`setColor`][LÖVE Shapes], [`setBackgroundColor`][LÖVE Shapes], [`setLineWidth`][LÖVE Shapes], [`newFont`][LÖVE Words], [`setFont`][LÖVE Words], [`push`][LÖVE Windmills], [`pop`][LÖVE Windmills], [`translate`][LÖVE Windmills], [`rotate`][LÖVE Windmills], [`scale`][LÖVE Windmills], [`getWidth`][LÖVE Words], [`getHeight`][LÖVE Words] |
| `love.keyboard` | [`isDown`][LÖVE Keys], [`setKeyRepeat`][LÖVE Keys] |
| `love.mouse` | [`getPosition`][LÖVE Mouse], [`getX`][LÖVE Mouse], [`getY`][LÖVE Mouse], [`isDown`][LÖVE Mouse], [`setVisible`][LÖVE Mouse] |
| `love.timer` | [`getTime`][LÖVE Timer], [`getDelta`][LÖVE Timer], [`getFPS`][LÖVE Timer] |
| Your own | [`love.load`][LÖVE Shapes], [`love.update`][LÖVE Windmills], [`love.draw`][LÖVE Shapes], [`love.keypressed`][LÖVE Keys], [`love.keyreleased`][LÖVE Keys], [`love.textinput`][LÖVE Keys], [`love.mousepressed`][LÖVE Mouse], [`love.mousereleased`][LÖVE Mouse], [`love.mousemoved`][LÖVE Mouse], [`love.wheelmoved`][LÖVE Mouse] |

`love.event.quit()` stops the game.

## Finding Problems

Errors go in the console, with the file and the line. A loop that never ends gets stopped after about 5 seconds.

## What Doesn't Work Yet

- Pictures, sounds and `love.physics`. Draw with shapes instead.
- `os.execute` and anything else that starts another program.
- Saving files. Your program can write them, but they go away when it stops.

[Adding Machine]: https://runthisthing.com/program/a8cb147928fc
[LÖVE Keys]: https://runthisthing.com/program/6337560e9837
[LÖVE Mouse]: https://runthisthing.com/program/79719390ca3f
[LÖVE Shapes]: https://runthisthing.com/program/299f2af2b157
[LÖVE Timer]: https://runthisthing.com/program/d7154d76aa8b
[LÖVE Windmills]: https://runthisthing.com/program/cd1ef66bc95d
[LÖVE Words]: https://runthisthing.com/program/e4e9d12ff7b3
[Party in Three Files]: https://runthisthing.com/program/db644e9c9782
[Reading a Treasure Map]: https://runthisthing.com/program/0ba3e2a76cae
