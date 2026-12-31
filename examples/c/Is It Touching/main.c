// Move your mouse into things
#include "raylib.h"

int main(void) {
    Rectangle box = {40, 60, 120, 90}, button = {110, 290, 180, 60};
    Vector2 ball = {300, 110};

    InitWindow(400, 400, "Is It Touching");
    SetTargetFPS(60);

    while (!WindowShouldClose()) {
        Vector2 mouse = GetMousePosition();
        Rectangle square = {mouse.x - 20, mouse.y - 20, 40, 40};

        bool onBox = CheckCollisionRecs(square, box); // two rectangles
        bool onBall = CheckCollisionCircles(mouse, 20, ball, 50); // two circles
        bool onButton = CheckCollisionPointRec(mouse, button); // a point and a rectangle

        BeginDrawing();
        ClearBackground(RAYWHITE);
        DrawRectangleRec(box, onBox ? RED : LIGHTGRAY);
        DrawCircleV(ball, 50, onBall ? RED : LIGHTGRAY);
        DrawRectangleRec(button, onButton ? RED : LIGHTGRAY);
        DrawText("Rectangles", 48, 95, 20, BLACK);
        DrawText("Circles", 268, 100, 20, BLACK);
        DrawText("Point", 172, 310, 20, BLACK);

        DrawRectangleRec(square, Fade(BLUE, 0.4));
        DrawCircleV(mouse, 20, Fade(BLUE, 0.6));
        EndDrawing();
    }

    CloseWindow();
    return 0;
}
