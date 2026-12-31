// Left and right to move. Space starts over
#include <string>
#include "raylib.h"

int main() {
    Rectangle basket = {160, 350, 80, 26};
    Vector2 egg = {200, 0};
    int caught = 0, missed = 0;
    InitWindow(400, 400, "Catch the Eggs");
    SetTargetFPS(60);
    SetExitKey(KEY_NULL); // or Escape would end it

    while (!WindowShouldClose()) {
        float time = GetFrameTime(); // seconds since the last frame, so it's the same speed on every computer
        if (IsKeyDown(KEY_LEFT) && basket.x > 0) basket.x -= 360 * time;
        if (IsKeyDown(KEY_RIGHT) && basket.x < 320) basket.x += 360 * time;
        if (IsKeyPressed(KEY_SPACE)) caught = missed = 0;

        egg.y += (180 + caught * 12) * time;
        bool got = CheckCollisionCircleRec(egg, 12, basket);
        if (got) caught++;
        else if (egg.y > 400) missed++;
        if (got || egg.y > 400) egg = {(float)GetRandomValue(20, 380), -10};

        BeginDrawing();
        ClearBackground({255, 240, 200, 255});
        DrawEllipse(egg.x, egg.y, 10, 13, WHITE);
        DrawEllipseLines(egg.x, egg.y, 10, 13, BROWN);
        DrawRectangleRounded(basket, 0.6, 8, BROWN);
        std::string words = "Caught " + std::to_string(caught) + ", missed " + std::to_string(missed);
        DrawText(words.c_str(), 200 - MeasureText(words.c_str(), 24) / 2, 20, 24, DARKBROWN);
        EndDrawing();
    }
    CloseWindow();
}
