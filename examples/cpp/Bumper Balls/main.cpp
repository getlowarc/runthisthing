// Point at one to see it light up. Click the button for another
#include <cmath>
#include <vector>
#include "raylib.h"
#include "raymath.h"

class Ball {
public:
    Vector2 at, speed;
    float size;
    Color color;

    Ball() {
        size = GetRandomValue(12, 28);
        at = {(float)GetRandomValue(40, 360), (float)GetRandomValue(40, 280)};
        speed = {GetRandomValue(-30, 30) / 10.0f, GetRandomValue(-30, 30) / 10.0f};
        color = ColorFromHSV(GetRandomValue(0, 360), 0.6, 0.95);
    }

    void move() {
        at = Vector2Add(at, speed);
        if (at.x < size || at.x > 400 - size) speed.x *= -1;
        if (at.y < size || at.y > 320 - size) speed.y *= -1;
        at = Vector2Clamp(at, {size, size}, {400 - size, 320 - size});
    }

    void bump(Ball &other) {
        if (!CheckCollisionCircles(at, size, other.at, other.size)) return;
        std::swap(speed, other.speed);
        Vector2 way = Vector2Normalize(Vector2Subtract(at, other.at)); // away from the other one
        at = Vector2Add(at, Vector2Scale(way, 2));
        other.at = Vector2Subtract(other.at, Vector2Scale(way, 2));
    }
};

int main() {
    InitWindow(400, 400, "Bumper Balls");
    SetTargetFPS(60);
    std::vector<Ball> balls(8);
    Rectangle button = {130, 340, 140, 44};

    while (!WindowShouldClose()) {
        Vector2 mouse = GetMousePosition();
        bool over = CheckCollisionPointRec(mouse, button);
        if (over && IsMouseButtonPressed(MOUSE_BUTTON_LEFT) && balls.size() < 30) balls.emplace_back();

        for (Ball &ball : balls) ball.move();
        for (size_t a = 0; a < balls.size(); a++) {
            for (size_t b = a + 1; b < balls.size(); b++) balls[a].bump(balls[b]);
        }

        BeginDrawing();
        ClearBackground(RAYWHITE);
        DrawLine(0, 320, 400, 320, LIGHTGRAY);
        for (const Ball &ball : balls) DrawCircleV(ball.at, ball.size, CheckCollisionPointCircle(mouse, ball.at, ball.size) ? BLACK : ball.color);
        DrawRectangleRec(button, over ? BLUE : DARKBLUE);
        DrawText("Add one", 160, 352, 20, WHITE);
        EndDrawing();
    }
    CloseWindow();
}
