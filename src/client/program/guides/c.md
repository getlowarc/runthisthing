# C Guide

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
| `.c` | C code. All of them get built into one program, and only one can have a `main` |
| `.h` | Headers, for sharing things between `.c` files |
| `.txt`, `.csv` | Text your program can read |
| `.md` | Docs, like this one. They all show up in the Docs tab |

Use another file's functions by putting them in a header:

```c
#include "player.h"
```

## Reading a File

```c
FILE *file = fopen("level.txt", "r");
char line[100];
while (fgets(line, 100, file)) printf("%s", line);
fclose(file);
```

Names start from the folder your main file is in.

## Waiting

```c
#include <unistd.h>

sleep(1);        // a second
usleep(500000);  // half of one
```

## Random Numbers

```c
#include <stdlib.h>
#include <time.h>

srand(time(0));
int dice = rand() % 6 + 1;
```

## Finding Problems

Errors go in the console, with the file and the line. Press Stop to end a loop that never finishes.

If a program crashes while it runs, it can't say which line did it. Print a few things along the way to find the spot.

## What Doesn't Work

- `goto` can't jump back up. Use a loop.
- `system`, threads and anything else that starts another program.
- raylib's pictures, sounds, 3D, gamepads and gestures. Draw with shapes.
- Saving files. Your program can write them, but they go away when it stops.
