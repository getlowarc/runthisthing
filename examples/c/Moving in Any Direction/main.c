// Hold the arrow keys, two at a time too
#include "raylib.h"
#include "raymath.h"

int main(void) {
    Vector2 player = {200, 200}, dog = {60, 330};

    InitWindow(400, 400, "Moving in Any Direction");
    SetTargetFPS(60);

    while (!WindowShouldClose()) {
        Vector2 way = {IsKeyDown(KEY_RIGHT) - IsKeyDown(KEY_LEFT), IsKeyDown(KEY_DOWN) - IsKeyDown(KEY_UP)};
        way = Vector2Normalize(way); // makes it 1 long, or going sideways would be faster
        player = Vector2Add(player, Vector2Scale(way, 4));
        player.x = Clamp(player.x, 20, 380);
        player.y = Clamp(player.y, 20, 380);

        // the dog goes part of the way to you every frame
        if (Vector2Distance(dog, player) > 45) {
            dog.x = Lerp(dog.x, player.x, 0.04);
            dog.y = Lerp(dog.y, player.y, 0.04);
        }

        BeginDrawing();
        ClearBackground((Color){190, 225, 160, 255});
        DrawCircleV(dog, 14, BROWN);
        DrawCircle(dog.x - 9, dog.y - 11, 6, DARKBROWN);
        DrawCircle(dog.x + 9, dog.y - 11, 6, DARKBROWN);
        DrawCircleV(player, 20, BLUE);
        DrawLineEx(player, Vector2Add(player, Vector2Scale(way, 34)), 5, DARKBLUE);
        EndDrawing();
    }

    CloseWindow();
    return 0;
}
