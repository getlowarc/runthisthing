#include "raylib.h"

int main(void) {
    Color named[] = {RED, ORANGE, GOLD, LIME, SKYBLUE, VIOLET};

    InitWindow(400, 400, "Color Wheel");
    SetTargetFPS(60);

    while (!WindowShouldClose()) {
        BeginDrawing();
        ClearBackground(RAYWHITE);

        // ColorFromHSV goes around the rainbow, from 0 to 360
        for (int i = 0; i < 360; i += 6) {
            DrawCircleSector((Vector2){200, 160}, 130, i, i + 6.5, 4, ColorFromHSV(i + GetTime() * 40, 0.8, 1));
        }
        DrawCircle(200, 160, 60, RAYWHITE);

        // Fade makes one see-through, from 0 to 1
        for (int i = 0; i < 6; i++) {
            DrawRectangle(35 + i * 56, 315, 50, 50, Fade(named[i], 0.35));
            DrawRectangle(35 + i * 56, 315, 50, 22, named[i]);
        }
        EndDrawing();
    }

    CloseWindow();
    return 0;
}
