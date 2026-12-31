// Hold left and right to move, and press space to shoot
#include "raylib.h"

#define MOST 20

int main(void) {
    float x = 200;
    Vector2 shots[MOST] = {0};
    int next = 0;

    InitWindow(400, 400, "Hover Ship");
    SetTargetFPS(60);

    while (!WindowShouldClose()) {
        // IsKeyDown is true the whole time you hold it
        if (IsKeyDown(KEY_LEFT)) x -= 5;
        if (IsKeyDown(KEY_RIGHT)) x += 5;
        if (x < 25) x = 25;
        if (x > 375) x = 375;

        // IsKeyPressed is only true once
        if (IsKeyPressed(KEY_SPACE)) {
            shots[next] = (Vector2){x, 330};
            next = (next + 1) % MOST;
        }

        BeginDrawing();
        ClearBackground(BLACK);
        for (int i = 0; i < 40; i++) DrawRectangle(i * 97 % 400, (i * 53 + GetTime() * 40) - 400 * (int)((i * 53 + GetTime() * 40) / 400), 2, 2, GRAY);
        for (int i = 0; i < MOST; i++) {
            shots[i].y -= 8;
            if (shots[i].y > 0) DrawRectangle(shots[i].x - 2, shots[i].y, 4, 14, YELLOW);
        }
        DrawTriangle((Vector2){x, 325}, (Vector2){x - 25, 370}, (Vector2){x + 25, 370}, SKYBLUE);
        DrawCircle(x, 355, 7, WHITE);
        EndDrawing();
    }

    CloseWindow();
    return 0;
}
