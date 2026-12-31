# C++ Guide

Version 1.1, updated December 31, 2026

This is C++20, built by [Clang](https://clang.llvm.org) right in your browser. You don't need any setup: press Run, and what you print shows up in the console. The first run downloads Clang, so it takes a bit. After that it's quick.

This file is only here to help. Change it or delete it whenever you want.

## The Basics

```cpp
#include <iostream>
#include <string>

int main() {
    std::string name;
    int age;

    std::cout << "What's your name? ";
    std::getline(std::cin, name);
    std::cout << "How old are you? ";
    std::cin >> age;

    std::cout << "Hi " << name << "! Next year you'll be " << age + 1 << "." << std::endl;
    return 0;
}
```

Example: [Name Backwards]

`std::cin` and `std::getline` wait for you to type in the console and press Enter.

## Lists

```cpp
#include <algorithm>
#include <vector>

std::vector<int> scores = {40, 95, 72};
scores.push_back(88);
std::sort(scores.begin(), scores.end());
for (int score : scores) std::cout << score << "\n";
```

Examples: [Sorting Scores], [Fruit Stand]

The whole standard library is here, like `std::map`, `std::set`, `std::format` and `std::unique_ptr`.

## Classes

```cpp
class Dog {
public:
    Dog(std::string name) : name(name) {}
    void bark() const { std::cout << name << " says woof\n"; }

private:
    std::string name;
};

Dog biscuit("Biscuit");
biscuit.bark();
```

Example: [Zoo of Classes]

## Drawing and Games

[raylib](https://www.raylib.com) is built in. Include it, and your program gets a window. Move with the arrow keys and grab the coins:

```cpp
#include "raylib.h"

int main() {
    Rectangle player = {180, 180, 40, 40};
    Vector2 coin = {80, 80};
    int score = 0;

    InitWindow(400, 400, "Coins");
    SetTargetFPS(60);

    while (!WindowShouldClose()) {
        float speed = 200 * GetFrameTime();
        if (IsKeyDown(KEY_RIGHT)) player.x += speed;
        if (IsKeyDown(KEY_LEFT)) player.x -= speed;
        if (IsKeyDown(KEY_DOWN)) player.y += speed;
        if (IsKeyDown(KEY_UP)) player.y -= speed;

        if (CheckCollisionCircleRec(coin, 10, player)) {
            score++;
            coin.x = GetRandomValue(20, 380);
            coin.y = GetRandomValue(20, 380);
        }

        BeginDrawing();
        ClearBackground(RAYWHITE);
        DrawCircleV(coin, 10, GOLD);
        DrawRectangleRec(player, BLUE);
        DrawText(TextFormat("Score: %d", score), 10, 10, 20, DARKGRAY);
        EndDrawing();
    }

    CloseWindow();
    return 0;
}
```

Example: [Catch the Eggs]

| To do this | Use |
| --- | --- |
| Shapes | [`DrawRectangle`][Rolling Shapes], [`DrawCircle`][Rolling Shapes], [`DrawLine`][Rolling Shapes], [`DrawTriangle`][Rolling Shapes], [`DrawPoly`][Rolling Shapes], [`DrawRing`][Rolling Shapes] |
| Text | [`DrawText`][Rolling Shapes], [`MeasureText`][Catch the Eggs], [`TextFormat`][Rolling Shapes] |
| Keys | [`IsKeyDown`][Catch the Eggs] while it's held, [`IsKeyPressed`][Catch the Eggs] once |
| Mouse | [`GetMousePosition`][Bumper Balls], [`IsMouseButtonPressed`][Bumper Balls], [`GetMouseWheelMove`][Space Map] |
| Things touching | [`CheckCollisionRecs`][Space Map], [`CheckCollisionCircles`][Bumper Balls], [`CheckCollisionPointRec`][Bumper Balls] |
| A camera | [`BeginMode2D`][Space Map], [`EndMode2D`][Space Map] |
| Colors | [`RED`][Space Map], `SKYBLUE` and the rest, [`Fade`][Star Trail], [`ColorFromHSV`][Rolling Shapes] |
| Moving in any direction | [`Vector2Add`][Bumper Balls], [`Vector2Normalize`][Star Trail] and [`Lerp`][Space Map], from `raymath.h` |

Escape ends the game. `SetExitKey(KEY_NULL)` turns that off. The [raylib cheatsheet](https://www.raylib.com/cheatsheet/cheatsheet.html) lists more.

## Files

| File | What it does |
| --- | --- |
| `.cpp`, `.cc` | C++ code. All of them get built into one program, and only one can have a `main` |
| `.h`, `.hpp` | Headers, for sharing things between files |
| `.c` | C code. It gets built in too |
| `.txt`, `.csv` | Text your program can read |
| `.md` | Docs, like this one. They all show up in the Docs tab |

Use another file's functions by putting them in a header:

```cpp
#include "player.h"
```

Example: [Vending Machine]

## Reading a File

```cpp
#include <fstream>

std::ifstream file("level.txt");
std::string line;
while (std::getline(file, line)) std::cout << line << "\n";
```

Example: [Longest Word]

Names start from the folder your main file is in.

## Waiting

```cpp
#include <chrono>
#include <thread>

std::this_thread::sleep_for(std::chrono::milliseconds(500));
```

Example: [Loading Bar]

## Random Numbers

```cpp
#include <random>

std::mt19937 random(std::random_device{}());
std::uniform_int_distribution<int> dice(1, 6);
std::cout << dice(random) << "\n";
```

Example: [Lucky Numbers]

## Catching Errors

```cpp
try {
    int number = std::stoi("abc");
} catch (const std::invalid_argument &error) {
    std::cout << "That isn't a number.\n";
}
```

Example: [Careful Calculator]

Programs with `try` or `throw` in them take a couple of seconds longer to start.

## Finding Problems

Errors go in the console, with the file and the line. Press Stop to end a loop that never finishes.

If a program crashes while it runs, it can't say which line did it. Print a few things along the way to find the spot.

## What Doesn't Work

- `system`, `std::thread` and anything else that runs two things at once.
- raylib's pictures, sounds, 3D, gamepads and gestures. Draw with shapes.
- Saving files. Your program can write them, but they go away when it stops.

[Bumper Balls]: https://runthisthing.com/program/9e53f5bb0ada
[Careful Calculator]: https://runthisthing.com/program/514c461f9254
[Catch the Eggs]: https://runthisthing.com/program/041dcda94458
[Fruit Stand]: https://runthisthing.com/program/3cda8ce79c0b
[Loading Bar]: https://runthisthing.com/program/8afc94aceeeb
[Longest Word]: https://runthisthing.com/program/0623e942f246
[Lucky Numbers]: https://runthisthing.com/program/0e0007bc9f76
[Name Backwards]: https://runthisthing.com/program/9e02253e280a
[Rolling Shapes]: https://runthisthing.com/program/e014dab62f61
[Sorting Scores]: https://runthisthing.com/program/63843b97f8c2
[Space Map]: https://runthisthing.com/program/39abdc92f931
[Star Trail]: https://runthisthing.com/program/734922ac17ac
[Vending Machine]: https://runthisthing.com/program/1bb773c20606
[Zoo of Classes]: https://runthisthing.com/program/b07bca76bd9c
