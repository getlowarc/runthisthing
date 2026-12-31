#include "raylib.h"

// MeasureText says how wide the words are, so half of that goes on each side
void center(const char *words, int y, int size, Color color) {
    DrawText(words, (GetScreenWidth() - MeasureText(words, size)) / 2, y, size, color);
}

int main(void) {
    InitWindow(400, 400, "Centering Words");
    SetTargetFPS(60);

    while (!WindowShouldClose()) {
        BeginDrawing();
        ClearBackground(DARKBLUE);
        DrawLine(200, 0, 200, 400, BLUE);
        center("Hi", 60, 60, GOLD);
        center("Always in the middle", 170, 26, WHITE);
        center(TextFormat("%.1f seconds", GetTime()), 240, 30, SKYBLUE); // puts numbers in words
        center(TextFormat("%d frames a second", GetFPS()), 310, 20, LIGHTGRAY);
        EndDrawing();
    }

    CloseWindow();
    return 0;
}
