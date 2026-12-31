// Move your mouse, click for a burst, and scroll for bigger stars
#include <vector>
#include "raylib.h"
#include "raymath.h"

struct Star {
    Vector2 at, speed;
    float life, hue;
};

int main() {
    std::vector<Star> stars;
    float size = 9;
    InitWindow(400, 400, "Star Trail");
    SetTargetFPS(60);

    while (!WindowShouldClose()) {
        Vector2 mouse = GetMousePosition();
        if (mouse.x == 0 && mouse.y == 0) mouse = {200 + 120 * cosf(GetTime() * 2), 200 + 90 * sinf(GetTime() * 3)}; // until you move it
        size = Clamp(size + GetMouseWheelMove(), 3, 30);

        int more = IsMouseButtonPressed(MOUSE_BUTTON_LEFT) ? 60 : 2;
        for (int i = 0; i < more; i++) {
            Vector2 way = Vector2Normalize({(float)GetRandomValue(-100, 100), (float)GetRandomValue(-100, 100)});
            stars.push_back({mouse, Vector2Scale(way, GetRandomValue(5, 30) / 10.0f), 1, (float)GetRandomValue(0, 360)});
        }

        BeginDrawing();
        ClearBackground({15, 15, 35, 255});
        for (Star &star : stars) {
            star.at = Vector2Add(star.at, star.speed);
            star.life -= 0.015;
            DrawPoly(star.at, 5, size * star.life, star.life * 300, Fade(ColorFromHSV(star.hue, 0.6, 1), star.life));
        }
        std::erase_if(stars, [](const Star &star) { return star.life <= 0; }); // takes out the ones that are gone
        EndDrawing();
    }
    CloseWindow();
}
