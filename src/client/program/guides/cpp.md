# C++ Guide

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

| To do this | Use |
| --- | --- |
| Shapes | `DrawRectangle`, `DrawCircle`, `DrawLine`, `DrawTriangle`, `DrawPoly`, `DrawRing` |
| Text | `DrawText`, `MeasureText`, `TextFormat` |
| Keys | `IsKeyDown` while it's held, `IsKeyPressed` once |
| Mouse | `GetMousePosition`, `IsMouseButtonPressed`, `GetMouseWheelMove` |
| Things touching | `CheckCollisionRecs`, `CheckCollisionCircles`, `CheckCollisionPointRec` |
| A camera | `BeginMode2D`, `EndMode2D` |
| Colors | `RED`, `SKYBLUE` and the rest, `Fade`, `ColorFromHSV` |
| Moving in any direction | `Vector2Add`, `Vector2Normalize` and `Lerp`, from `raymath.h` |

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

## Reading a File

```cpp
#include <fstream>

std::ifstream file("level.txt");
std::string line;
while (std::getline(file, line)) std::cout << line << "\n";
```

Names start from the folder your main file is in.

## Waiting

```cpp
#include <chrono>
#include <thread>

std::this_thread::sleep_for(std::chrono::milliseconds(500));
```

## Random Numbers

```cpp
#include <random>

std::mt19937 random(std::random_device{}());
std::uniform_int_distribution<int> dice(1, 6);
std::cout << dice(random) << "\n";
```

## Catching Errors

```cpp
try {
    int number = std::stoi("abc");
} catch (const std::invalid_argument &error) {
    std::cout << "That isn't a number.\n";
}
```

Programs with `try` or `throw` in them take a couple of seconds longer to start.

## Finding Problems

Errors go in the console, with the file and the line. Press Stop to end a loop that never finishes.

If a program crashes while it runs, it can't say which line did it. Print a few things along the way to find the spot.

## What Doesn't Work

- `system`, `std::thread` and anything else that runs two things at once.
- raylib's pictures, sounds, 3D, gamepads and gestures. Draw with shapes.
- Saving files. Your program can write them, but they go away when it stops.
