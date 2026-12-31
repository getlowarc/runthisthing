// Hold the arrow keys to look around, and scroll to zoom
#include <cmath>
#include "raylib.h"
#include "raymath.h"

int main() {
    Rectangle ship = {-20, -110, 40, 20}, gate = {180, -160, 60, 60};
    Camera2D camera = {{200, 200}, {0, 0}, 0, 1}; // offset, target, turn, zoom
    Vector2 going = {0, 0};
    InitWindow(400, 400, "Space Map");
    SetTargetFPS(60);

    while (!WindowShouldClose()) {
        going.x += (IsKeyDown(KEY_RIGHT) - IsKeyDown(KEY_LEFT)) * 6;
        going.y += (IsKeyDown(KEY_DOWN) - IsKeyDown(KEY_UP)) * 6;
        camera.target.x = Lerp(camera.target.x, going.x, 0.1); // slides there
        camera.target.y = Lerp(camera.target.y, going.y, 0.1);
        camera.zoom = Clamp(camera.zoom + GetMouseWheelMove() * 0.1, 0.3, 3);
        ship.x = 220 * sinf(GetTime());
        bool inside = CheckCollisionRecs(ship, gate);

        BeginDrawing();
        ClearBackground(BLACK);
        BeginMode2D(camera);
        for (int i = 0; i < 300; i++) DrawCircle((i * 137) % 1600 - 800, (i * 251) % 1600 - 800, i % 3 + 1, Fade(WHITE, 0.7));
        DrawCircle(0, 0, 50, GOLD);
        for (int i = 1; i <= 5; i++) {
            float angle = GetTime() / i + i;
            DrawCircleLines(0, 0, 50 + i * 60, DARKGRAY);
            DrawCircle(cosf(angle) * (50 + i * 60), sinf(angle) * (50 + i * 60), 8 + i * 3 % 14, ColorFromHSV(i * 70, 0.6, 1));
        }
        DrawRectangleLinesEx(gate, 4, inside ? GREEN : RED);
        DrawRectangleRec(ship, LIGHTGRAY);
        EndMode2D();
        DrawText(TextFormat("Zoom: %.1f", camera.zoom), 12, 12, 20, WHITE);
        EndDrawing();
    }
    CloseWindow();
}
