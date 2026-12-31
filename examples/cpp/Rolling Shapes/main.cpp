#include <cmath>
#include "raylib.h"

int main() {
    InitWindow(400, 400, "Rolling Shapes");
    SetTargetFPS(60);

    while (!WindowShouldClose()) {
        float turn = GetTime() * 60;

        BeginDrawing();
        ClearBackground(BEIGE);

        // 3 sides, then 4, then 5
        for (int sides = 3; sides <= 8; sides++) {
            float x = 70 + (sides - 3) % 3 * 130, y = sides < 6 ? 90 : 210;
            DrawPoly({x, y}, sides, 45, turn, ColorFromHSV(sides * 55, 0.7, 0.9));
            DrawText(TextFormat("%d", sides), x - MeasureText(TextFormat("%d", sides), 20) / 2, y - 10, 20, WHITE);
        }

        DrawRing({70, 335}, 25, 45, turn, turn + 250, 32, MAROON);
        DrawTriangle({200, 290}, {155, 370}, {245, 370}, DARKGREEN);
        DrawRectangle(290, 300, 80, 60, DARKBLUE);
        DrawCircle(330, 330, 20, GOLD);
        DrawLine(20, 385, 380, 385, BROWN);
        EndDrawing();
    }
    CloseWindow();
}
