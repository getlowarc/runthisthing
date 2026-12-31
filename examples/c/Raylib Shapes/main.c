#include "raylib.h"

int main(void) {
    InitWindow(400, 400, "Raylib Shapes");
    SetTargetFPS(60);

    while (!WindowShouldClose()) {
        BeginDrawing();
        ClearBackground(RAYWHITE);

        DrawRectangle(30, 50, 90, 60, RED);
        DrawCircle(200, 80, 40, ORANGE);
        DrawLine(290, 110, 370, 50, DARKGRAY);

        // the corners go the way opposite to a clock
        DrawTriangle((Vector2){75, 170}, (Vector2){30, 240}, (Vector2){120, 240}, GREEN);
        DrawPoly((Vector2){200, 205}, 6, 42, GetTime() * 30, SKYBLUE); // 6 sides, and it turns
        DrawRing((Vector2){330, 205}, 26, 42, 0, 270, 32, PURPLE); // from 0 to 270 degrees

        DrawText("Rectangle", 27, 118, 18, DARKGRAY);
        DrawText("Circle", 172, 126, 18, DARKGRAY);
        DrawText("Line", 310, 118, 18, DARKGRAY);
        DrawText("Triangle", 38, 256, 18, DARKGRAY);
        DrawText("Poly", 180, 256, 18, DARKGRAY);
        DrawText("Ring", 310, 256, 18, DARKGRAY);
        DrawText("Shapes!", 135, 330, 34, BLACK);
        EndDrawing();
    }

    CloseWindow();
    return 0;
}
