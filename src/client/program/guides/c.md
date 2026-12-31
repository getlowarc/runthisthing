# C Guide

Version 1.2, updated December 31, 2026

This is C, built by [xcc](https://github.com/tyfkda/xcc) right in your browser. You don't need any setup: press Run, and what you print shows up in the console.

This file is only here to help. Change it or delete it whenever you want.

## The Basics

```c
#include <stdio.h>

int main(void) {
    char name[20];
    int age;

    printf("What's your name? ");
    scanf("%19s", name);
    printf("How old are you? ");
    scanf("%d", &age);

    printf("Hi %s! Next year you'll be %d.\n", name, age + 1);
    return 0;
}
```

Example: [Silly Story]

`scanf`, `fgets` and `getchar` wait for you to type in the console and press Enter.

## Drawing and Games

[raylib](https://www.raylib.com) is built in. Include it, and your program gets a window. Move with the arrow keys and grab the coins:

```c
#include "raylib.h"

int main(void) {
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
            coin = (Vector2){GetRandomValue(20, 380), GetRandomValue(20, 380)};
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

Example: [Grabbing Coins]

| To do this | Use |
| --- | --- |
| Shapes | [`DrawRectangle`][Raylib Shapes], [`DrawCircle`][Raylib Shapes], [`DrawLine`][Raylib Shapes], [`DrawTriangle`][Raylib Shapes], [`DrawPoly`][Raylib Shapes], [`DrawRing`][Raylib Shapes] |
| Text | [`DrawText`][Raylib Shapes], [`MeasureText`][Centering Words], [`TextFormat`][Centering Words] |
| Keys | [`IsKeyDown`][Hover Ship] while it's held, [`IsKeyPressed`][Pause With Escape] once |
| Mouse | [`GetMousePosition`][Planting Flowers], [`IsMouseButtonPressed`][Planting Flowers], [`GetMouseWheelMove`][Planting Flowers] |
| Things touching | [`CheckCollisionRecs`][Is It Touching], [`CheckCollisionCircles`][Is It Touching], [`CheckCollisionPointRec`][Is It Touching] |
| A camera | [`BeginMode2D`][Camera That Follows], [`EndMode2D`][Camera That Follows] |
| Colors | [`RED`][Color Wheel], [`SKYBLUE`][Color Wheel] and the rest, [`Fade`][Color Wheel], [`ColorFromHSV`][Color Wheel] |
| Moving in any direction | [`Vector2Add`][Moving in Any Direction], [`Vector2Normalize`][Moving in Any Direction] and [`Lerp`][Moving in Any Direction], from `raymath.h` |

Escape ends the game. `SetExitKey(KEY_NULL)` turns that off. The [raylib cheatsheet](https://www.raylib.com/cheatsheet/cheatsheet.html) lists more.

## Files

| File | What it does |
| --- | --- |
| `.c` | C code. All of them get built into one program, and only one can have a `main` |
| `.h` | Headers, for sharing things between `.c` files |
| `.txt`, `.csv` | Text your program can read |
| `.md` | Docs, like this one. They all show up in the Docs tab |

Use another file's functions by putting them in a header:

```c
#include "player.h"
```

Example: [Robot in Its Own File]

## Reading a File

```c
FILE *file = fopen("level.txt", "r");
char line[100];
while (fgets(line, 100, file)) printf("%s", line);
fclose(file);
```

Example: [Counting Coins in a Level]

Names start from the folder your main file is in.

## Waiting

```c
#include <unistd.h>

sleep(1);        // a second
usleep(500000);  // half of one
```

Example: [Knock Knock]

## Random Numbers

```c
#include <stdlib.h>
#include <time.h>

srand(time(0));
int dice = rand() % 6 + 1;
```

Example: [Dice in C]

## Finding Problems

Errors go in the console, with the file and the line. Press Stop to end a loop that never finishes.

If a program crashes while it runs, it can't say which line did it. Print a few things along the way to find the spot.

## What Doesn't Work

- `goto` can't jump back up. Use a loop.
- `system`, threads and anything else that starts another program.
- raylib's pictures, sounds, 3D, gamepads and gestures. Draw with shapes.
- Saving files. Your program can write them, but they go away when it stops.

[Camera That Follows]: https://runthisthing.com/program/bc9488e2508a
[Centering Words]: https://runthisthing.com/program/06c745df18aa
[Color Wheel]: https://runthisthing.com/program/f76210fe84f6
[Counting Coins in a Level]: https://runthisthing.com/program/a49c630bd297
[Dice in C]: https://runthisthing.com/program/bc1e70f44542
[Grabbing Coins]: https://runthisthing.com/program/39cd390b3b74
[Hover Ship]: https://runthisthing.com/program/68a9a7c5d0f6
[Is It Touching]: https://runthisthing.com/program/967931df95ab
[Knock Knock]: https://runthisthing.com/program/7e0bdd58432a
[Moving in Any Direction]: https://runthisthing.com/program/82c81e6808c6
[Pause With Escape]: https://runthisthing.com/program/cbc45117a5c6
[Planting Flowers]: https://runthisthing.com/program/b57d035ac817
[Raylib Shapes]: https://runthisthing.com/program/3ddb7149edb9
[Robot in Its Own File]: https://runthisthing.com/program/43c52077218d
[Silly Story]: https://runthisthing.com/program/d51879e4025a
