# C# Guide

Version 1.1, updated December 31, 2026

This is C# 13 with [.NET](https://dotnet.microsoft.com) 10, right in your browser. You don't need any setup: press Run, and what you print shows up in the console. The first run downloads .NET, so it takes a bit. After that it's quick.

This file is only here to help. Change it or delete it whenever you want.

## The Basics

```cs
Console.Write("What's your name? ");
string name = Console.ReadLine();

Console.Write("How old are you? ");
int age = int.Parse(Console.ReadLine());

Console.WriteLine($"Hi {name}! Next year you'll be {age + 1}.");
```

Example: [Movie Tickets]

`Console.ReadLine` waits for you to type in the console and press Enter.

Your main file can start right away like that, or have a `Main` method. Both work:

```cs
class Program
{
    static void Main()
    {
        Console.WriteLine("Hello!");
    }
}
```

Example: [Starting With Main]

## Lists

```cs
List<int> scores = [40, 95, 72];
scores.Add(88);
scores.Sort();

foreach (int score in scores) Console.WriteLine(score);

Console.WriteLine(scores.Where(s => s > 50).Average());
```

Example: [Lists and LINQ]

`System`, `System.Collections.Generic`, `System.IO`, `System.Linq` and `System.Threading.Tasks` are already there. For anything else in .NET, put a `using` at the top:

```cs
using System.Text.RegularExpressions;
```

Example: [Checking a Password]

## Classes

Classes go after the rest of the code, or in their own file.

```cs
var biscuit = new Dog("Biscuit");
biscuit.Bark();

class Dog(string name)
{
    public void Bark() => Console.WriteLine($"{name} says woof");
}
```

Example: [Bank of Classes]

## A Small Game

```cs
int secret = Random.Shared.Next(1, 101);
int tries = 0;

while (true)
{
    Console.Write("Guess, 1 to 100: ");
    if (!int.TryParse(Console.ReadLine(), out int guess)) continue;
    tries++;

    if (guess < secret) Console.WriteLine("Higher");
    else if (guess > secret) Console.WriteLine("Lower");
    else break;
}

Console.WriteLine($"You got it in {tries}!");
```

Examples: [Higher or Lower], [Shuffling Cards]

## Files

| File | What it does |
| --- | --- |
| `.cs` | C# code. All of them get built into one program, and only one can be the start |
| `.txt`, `.csv`, `.json` | Text your program can read |
| `.md` | Docs, like this one. They all show up in the Docs tab |

You don't have to import your other files. Their classes are already there.

Example: [Pizza Shop in Two Files]

## Reading a File

```cs
foreach (string line in File.ReadLines("level.txt")) Console.WriteLine(line);
```

Example: [Reading a Maze]

Names start from the folder your main file is in.

## Waiting

```cs
await Task.Delay(500);
```

Example: [Egg Timer]

`Thread.Sleep(500)` works too.

## Catching Errors

```cs
try
{
    int number = int.Parse("abc");
}
catch (FormatException)
{
    Console.WriteLine("That isn't a number.");
}
```

Example: [When Things Go Wrong]

## Finding Problems

Errors go in the console, with the file and the line. Press Stop to end a loop that never finishes.

## What Doesn't Work

- Drawing, windows and Unity. C# programs only use the console here. For games with pictures, try PJS, or C++ with raylib.
- `Console.ReadKey` waits for Enter, and colors don't show.
- `new Thread`. Use `Task.Run` and `await`.
- NuGet packages.
- Saving files. Your program can write them, but they go away when it stops.

[Bank of Classes]: https://runthisthing.com/program/1899be030494
[Checking a Password]: https://runthisthing.com/program/6c3fb25c88e7
[Egg Timer]: https://runthisthing.com/program/a691dea8cf27
[Higher or Lower]: https://runthisthing.com/program/120b808662fb
[Lists and LINQ]: https://runthisthing.com/program/d2c05a6decd1
[Movie Tickets]: https://runthisthing.com/program/a5235cd7d7a9
[Pizza Shop in Two Files]: https://runthisthing.com/program/538069e6819f
[Reading a Maze]: https://runthisthing.com/program/a3c56e6da77c
[Shuffling Cards]: https://runthisthing.com/program/866628b37253
[Starting With Main]: https://runthisthing.com/program/4d22a70908e8
[When Things Go Wrong]: https://runthisthing.com/program/f40292e0d2d5
