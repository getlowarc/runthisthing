// Hold left and right. The world is bigger than the window
#include "raylib.h"
#include "raymath.h"

int main(void) {
    float x = 300;
    Camera2D camera = {0};
    camera.offset = (Vector2){200, 260}; // where the player goes on the screen
    camera.target = (Vector2){0, 0};
    camera.zoom = 1;

    InitWindow(400, 400, "Camera That Follows");
    SetTargetFPS(60);

    while (!WindowShouldClose()) {
        if (IsKeyDown(KEY_LEFT)) x -= 5;
        if (IsKeyDown(KEY_RIGHT)) x += 5;
        x = Clamp(x, 0, 2000);
        camera.target.x = Lerp(camera.target.x, x, 0.1); // a tenth of the way there every frame

        BeginDrawing();
        ClearBackground(SKYBLUE);

        BeginMode2D(camera); // everything until EndMode2D moves with the camera
        DrawRectangle(-300, 0, 2600, 200, DARKGREEN);
        for (int i = 0; i <= 20; i++) {
            DrawRectangle(i * 100 - 6, -60, 12, 60, BROWN);
            DrawCircle(i * 100, -75, 30, i % 2 ? GREEN : LIME);
            DrawText(TextFormat("%d", i), i * 100 - 6, 15, 20, WHITE);
        }
        DrawRectangle(x - 15, -40, 30, 40, RED);
        EndMode2D();

        DrawText("This stays put", 12, 12, 20, DARKBLUE);
        EndDrawing();
    }

    CloseWindow();
    return 0;
}
