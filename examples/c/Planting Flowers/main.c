// Click to plant one. Scroll to change the size
#include "raylib.h"

typedef struct { Vector2 at; float size; } Flower;

void drawFlower(Flower f, Color color) {
    DrawLineEx(f.at, (Vector2){f.at.x, f.at.y + f.size * 3}, 3, DARKGREEN);
    for (int i = 0; i < 6; i++) DrawCircleSector(f.at, f.size, i * 60, i * 60 + 45, 8, color);
    DrawCircleV(f.at, f.size * 0.35, GOLD);
}

int main(void) {
    Flower flowers[100] = {{{90, 250}, 28}, {{200, 220}, 36}, {{310, 260}, 24}};
    Color colors[] = {PINK, RED, VIOLET, ORANGE};
    int count = 3;
    float size = 25;

    InitWindow(400, 400, "Planting Flowers");
    SetTargetFPS(60);

    while (!WindowShouldClose()) {
        Vector2 mouse = GetMousePosition();
        size += GetMouseWheelMove() * 2;
        if (size < 8) size = 8;
        if (size > 60) size = 60;
        if (IsMouseButtonPressed(MOUSE_BUTTON_LEFT) && count < 100) flowers[count++] = (Flower){mouse, size};

        BeginDrawing();
        ClearBackground((Color){225, 245, 255, 255});
        DrawRectangle(0, 320, 400, 80, GREEN);
        for (int i = 0; i < count; i++) drawFlower(flowers[i], colors[i % 4]);
        DrawCircleLines(mouse.x, mouse.y, size, DARKGRAY);
        DrawText(TextFormat("%d flowers", count), 12, 12, 20, DARKGRAY);
        EndDrawing();
    }

    CloseWindow();
    return 0;
}
