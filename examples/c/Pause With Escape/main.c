// Click it first, then press Escape
#include "raylib.h"

int main(void) {
    bool paused = false;
    float x = 0;

    InitWindow(400, 400, "Pause With Escape");
    SetExitKey(KEY_NULL); // or Escape would end it
    SetTargetFPS(60);

    while (!WindowShouldClose()) {
        if (IsKeyPressed(KEY_ESCAPE)) paused = !paused;
        if (!paused) x += 120 * GetFrameTime(); // the same speed on every computer
        if (x > 440) x = -60;

        BeginDrawing();
        ClearBackground(SKYBLUE);
        DrawRectangle(0, 270, 400, 130, DARKGREEN);
        DrawRectangle(0, 250, 400, 40, GRAY);
        DrawRectangle(x - 40, 215, 80, 35, RED);
        DrawRectangle(x - 22, 193, 44, 24, RED);
        DrawCircle(x - 22, 252, 11, BLACK);
        DrawCircle(x + 22, 252, 11, BLACK);
        DrawText("Press Escape", 130, 340, 22, WHITE);
        if (paused) {
            DrawRectangle(0, 0, 400, 400, Fade(BLACK, 0.6));
            DrawText("Paused", 135, 170, 38, WHITE);
        }
        EndDrawing();
    }

    CloseWindow();
    return 0;
}
