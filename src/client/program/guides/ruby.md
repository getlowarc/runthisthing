# Ruby Guide

Version 1.2, updated December 31, 2026

This is real Ruby 4.0. You don't need any setup: write `puts "Hello!"`, press Run, and it shows up in the console.

This file is only here to help. Change it or delete it whenever you want.

## The Basics

```ruby
print "What's your name? "
name = gets.chomp
puts "Hi #{name}"

3.times do |i|
  puts i
  sleep 0.5
end
```

Example: [Birthday Cake]

`gets` waits for you to type in the console and press Enter. Use `gets.to_i` to get a number.

## Files

| File | What it does |
| --- | --- |
| `.rb` | Ruby code. One of them is the main file, and that's the one that runs |
| `.txt`, `.json`, `.csv` | Text your program can read |
| `.md` | Docs, like this one. They all show up in the Docs tab |

- To pick which file runs, open a `.rb` file's menu and choose "Set as Main File".
- To put a file in a folder, make the folder first or name the file something like `enemies/bat.rb`.

## Using Other Files

```ruby
require_relative "player"
require_relative "enemies/bat"
```

Example: [Bakery in Three Files]

## Reading a File

```ruby
File.foreach("level.txt") do |line|
  puts line
end
```

Example: [Counting Words in a File]

Names start from the folder your main file is in.

## What Comes with It

Most of what comes with Ruby is here, like `require "json"`, `require "set"` and `require "time"`.

Example: [Sets, Times and JSON]

## Putting Things on the Page

Ruby can use the page like JavaScript does:

```ruby
require "js"

document = JS.global[:document]
canvas = document.createElement("canvas")
canvas[:width] = 400
canvas[:height] = 400
document[:body].appendChild(canvas)

pen = canvas.getContext("2d")
x = 0
loop do
  pen.clearRect(0, 0, 400, 400)
  pen[:fillStyle] = "orange"
  pen.fillRect(x, 180, 40, 40)
  x = (x + 2) % 400
  sleep 1 / 60.0
end
```

Example: [Drawing With Ruby]

## Finding Problems

Errors go in the console, with the file and the line. Press Stop to end a loop that never finishes.

## What Doesn't Work

- Installing gems.
- `Thread`, `system` and anything else that starts another program.
- Saving files. Your program can write them, but they go away when it stops.

[Bakery in Three Files]: https://runthisthing.com/program/51fb45433f8e
[Birthday Cake]: https://runthisthing.com/program/dcc7516d0c62
[Counting Words in a File]: https://runthisthing.com/program/dd5a9c2638f9
[Drawing With Ruby]: https://runthisthing.com/program/cde0aec6c634
[Sets, Times and JSON]: https://runthisthing.com/program/28df6dd7a29d
