// Move with the arrow keys
#include "raylib.h"

int main(void) {
    Rectangle cat = {180, 190, 40, 34};
    Vector2 coins[5];
    int score = 0;

    InitWindow(400, 400, "Grabbing Coins");
    SetTargetFPS(60);
    for (int i = 0; i < 5; i++) coins[i] = (Vector2){GetRandomValue(20, 380), GetRandomValue(60, 380)};

    while (!WindowShouldClose()) {
        float step = 220 * GetFrameTime(); // 220 pixels a second on every computer
        if (IsKeyDown(KEY_LEFT)) cat.x -= step;
        if (IsKeyDown(KEY_RIGHT)) cat.x += step;
        if (IsKeyDown(KEY_UP)) cat.y -= step;
        if (IsKeyDown(KEY_DOWN)) cat.y += step;

        BeginDrawing();
        ClearBackground((Color){120, 190, 130, 255});
        for (int i = 0; i < 5; i++) {
            if (CheckCollisionCircleRec(coins[i], 12, cat)) { // a circle and a rectangle
                score++;
                coins[i] = (Vector2){GetRandomValue(20, 380), GetRandomValue(60, 380)};
            }
            DrawCircleV(coins[i], 12, GOLD);
            DrawCircleV(coins[i], 7, ORANGE);
        }

        DrawRectangleRec(cat, DARKGRAY);
        DrawTriangle((Vector2){cat.x, cat.y - 14}, (Vector2){cat.x, cat.y}, (Vector2){cat.x + 14, cat.y}, DARKGRAY);
        DrawTriangle((Vector2){cat.x + 40, cat.y - 14}, (Vector2){cat.x + 26, cat.y}, (Vector2){cat.x + 40, cat.y}, DARKGRAY);
        DrawCircle(cat.x + 11, cat.y + 14, 4, YELLOW);
        DrawCircle(cat.x + 29, cat.y + 14, 4, YELLOW);
        DrawText(TextFormat("Coins: %d", score), 12, 12, 24, WHITE);
        EndDrawing();
    }

    CloseWindow();
    return 0;
}
