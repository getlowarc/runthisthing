# C# Guide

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

## Lists

```cs
List<int> scores = [40, 95, 72];
scores.Add(88);
scores.Sort();

foreach (int score in scores) Console.WriteLine(score);

Console.WriteLine(scores.Where(s => s > 50).Average());
```

`System`, `System.Collections.Generic`, `System.IO`, `System.Linq` and `System.Threading.Tasks` are already there. For anything else in .NET, put a `using` at the top:

```cs
using System.Text.RegularExpressions;
```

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

## Files

| File | What it does |
| --- | --- |
| `.cs` | C# code. All of them get built into one program, and only one can be the start |
| `.txt`, `.csv`, `.json` | Text your program can read |
| `.md` | Docs, like this one. They all show up in the Docs tab |

You don't have to import your other files. Their classes are already there.

## Reading a File

```cs
foreach (string line in File.ReadLines("level.txt")) Console.WriteLine(line);
```

Names start from the folder your main file is in.

## Waiting

```cs
await Task.Delay(500);
```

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

## Finding Problems

Errors go in the console, with the file and the line. Press Stop to end a loop that never finishes.

## What Doesn't Work

- Drawing, windows and Unity. C# programs only use the console here. For games with pictures, try PJS, or C++ with raylib.
- `Console.ReadKey` waits for Enter, and colors don't show.
- `new Thread`. Use `Task.Run` and `await`.
- NuGet packages.
- Saving files. Your program can write them, but they go away when it stops.
