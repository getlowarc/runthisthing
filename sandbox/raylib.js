// raylib for .c and .cpp programs, drawn on a canvas. Only the 2D parts, with no pictures or sounds. c.js loads it when a program includes raylib.h or raymath.h

const raylibTypes = `#pragma once
#include <stdarg.h>
#include <stdbool.h>
#define RAYLIB_VERSION "5.5"
#ifdef __cplusplus
extern "C" {
#define CLITERAL(type) type
#else
#define CLITERAL(type) (type)
#endif
#ifndef PI
#define PI 3.14159265358979323846f
#endif
#define DEG2RAD (PI / 180.0f)
#define RAD2DEG (180.0f / PI)
typedef struct Vector2 { float x, y; } Vector2;
typedef struct Vector3 { float x, y, z; } Vector3;
typedef struct Vector4 { float x, y, z, w; } Vector4;
typedef struct Color { unsigned char r, g, b, a; } Color;
typedef struct Rectangle { float x, y, width, height; } Rectangle;
typedef struct Camera2D { Vector2 offset, target; float rotation, zoom; } Camera2D;
typedef struct Font { int baseSize, glyphCount, glyphPadding; } Font;
${Object.entries({ LIGHTGRAY: [200, 200, 200], GRAY: [130, 130, 130], DARKGRAY: [80, 80, 80], YELLOW: [253, 249, 0], GOLD: [255, 203, 0], ORANGE: [255, 161, 0], PINK: [255, 109, 194], RED: [230, 41, 55], MAROON: [190, 33, 55], GREEN: [0, 228, 48], LIME: [0, 158, 47], DARKGREEN: [0, 117, 44], SKYBLUE: [102, 191, 255], BLUE: [0, 121, 241], DARKBLUE: [0, 82, 172], PURPLE: [200, 122, 255], VIOLET: [135, 60, 190], DARKPURPLE: [112, 31, 126], BEIGE: [211, 176, 131], BROWN: [127, 106, 79], DARKBROWN: [76, 63, 47], WHITE: [255, 255, 255], BLACK: [0, 0, 0], BLANK: [0, 0, 0, 0], MAGENTA: [255, 0, 255], RAYWHITE: [245, 245, 245] })
  .map(([name, [r, g, b, a = 255]]) => `#define ${name} CLITERAL(Color){ ${r}, ${g}, ${b}, ${a} }`).join("\n")}
typedef enum {
  KEY_NULL = 0, KEY_APOSTROPHE = 39, KEY_COMMA = 44, KEY_MINUS, KEY_PERIOD, KEY_SLASH, KEY_ZERO, KEY_ONE, KEY_TWO, KEY_THREE, KEY_FOUR, KEY_FIVE, KEY_SIX, KEY_SEVEN, KEY_EIGHT, KEY_NINE,
  KEY_SEMICOLON = 59, KEY_EQUAL = 61, ${[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((c, i) => `KEY_${c} = ${65 + i}`).join(", ")}, KEY_LEFT_BRACKET = 91, KEY_BACKSLASH, KEY_RIGHT_BRACKET, KEY_GRAVE = 96, KEY_SPACE = 32,
  KEY_ESCAPE = 256, KEY_ENTER, KEY_TAB, KEY_BACKSPACE, KEY_INSERT, KEY_DELETE, KEY_RIGHT, KEY_LEFT, KEY_DOWN, KEY_UP, KEY_PAGE_UP, KEY_PAGE_DOWN, KEY_HOME, KEY_END,
  KEY_CAPS_LOCK = 280, KEY_SCROLL_LOCK, KEY_NUM_LOCK, KEY_PRINT_SCREEN, KEY_PAUSE, KEY_F1 = 290, KEY_F2, KEY_F3, KEY_F4, KEY_F5, KEY_F6, KEY_F7, KEY_F8, KEY_F9, KEY_F10, KEY_F11, KEY_F12,
  KEY_KP_0 = 320, KEY_KP_1, KEY_KP_2, KEY_KP_3, KEY_KP_4, KEY_KP_5, KEY_KP_6, KEY_KP_7, KEY_KP_8, KEY_KP_9, KEY_KP_DECIMAL, KEY_KP_DIVIDE, KEY_KP_MULTIPLY, KEY_KP_SUBTRACT, KEY_KP_ADD, KEY_KP_ENTER, KEY_KP_EQUAL,
  KEY_LEFT_SHIFT = 340, KEY_LEFT_CONTROL, KEY_LEFT_ALT, KEY_LEFT_SUPER, KEY_RIGHT_SHIFT, KEY_RIGHT_CONTROL, KEY_RIGHT_ALT, KEY_RIGHT_SUPER, KEY_KB_MENU
} KeyboardKey;
typedef enum { MOUSE_BUTTON_LEFT, MOUSE_BUTTON_RIGHT, MOUSE_BUTTON_MIDDLE, MOUSE_BUTTON_SIDE, MOUSE_BUTTON_EXTRA, MOUSE_BUTTON_FORWARD, MOUSE_BUTTON_BACK } MouseButton;
#define MOUSE_LEFT_BUTTON MOUSE_BUTTON_LEFT
#define MOUSE_RIGHT_BUTTON MOUSE_BUTTON_RIGHT
#define MOUSE_MIDDLE_BUTTON MOUSE_BUTTON_MIDDLE
typedef enum { MOUSE_CURSOR_DEFAULT, MOUSE_CURSOR_ARROW, MOUSE_CURSOR_IBEAM, MOUSE_CURSOR_CROSSHAIR, MOUSE_CURSOR_POINTING_HAND, MOUSE_CURSOR_RESIZE_EW, MOUSE_CURSOR_RESIZE_NS, MOUSE_CURSOR_RESIZE_NWSE, MOUSE_CURSOR_RESIZE_NESW, MOUSE_CURSOR_RESIZE_ALL, MOUSE_CURSOR_NOT_ALLOWED } MouseCursor;
typedef enum { BLEND_ALPHA, BLEND_ADDITIVE, BLEND_MULTIPLIED } BlendMode;
typedef enum { LOG_ALL, LOG_TRACE, LOG_DEBUG, LOG_INFO, LOG_WARNING, LOG_ERROR, LOG_FATAL, LOG_NONE } TraceLogLevel;
typedef enum { FLAG_FULLSCREEN_MODE = 2, FLAG_WINDOW_RESIZABLE = 4, FLAG_WINDOW_UNDECORATED = 8, FLAG_WINDOW_TRANSPARENT = 16, FLAG_MSAA_4X_HINT = 32, FLAG_VSYNC_HINT = 64, FLAG_WINDOW_HIGHDPI = 8192 } ConfigFlags;
`;

// the ones raylibGame does. A struct gets here as the place it sits in memory
const raylibDrawn = `void InitWindow(int width, int height, const char *title);
bool WindowShouldClose(void);
bool IsWindowReady(void);
bool IsWindowFocused(void);
void SetWindowSize(int width, int height);
int GetScreenWidth(void);
int GetScreenHeight(void);
void ShowCursor(void);
void HideCursor(void);
bool IsCursorHidden(void);
bool IsCursorOnScreen(void);
void SetMouseCursor(int cursor);
void SetTargetFPS(int fps);
float GetFrameTime(void);
double GetTime(void);
int GetFPS(void);
void ClearBackground(Color color);
void BeginDrawing(void);
void BeginMode2D(Camera2D camera);
void EndMode2D(void);
void BeginScissorMode(int x, int y, int width, int height);
void EndScissorMode(void);
void BeginBlendMode(int mode);
void EndBlendMode(void);
bool IsKeyPressed(int key);
bool IsKeyPressedRepeat(int key);
bool IsKeyDown(int key);
bool IsKeyReleased(int key);
int GetKeyPressed(void);
int GetCharPressed(void);
void SetExitKey(int key);
bool IsMouseButtonPressed(int button);
bool IsMouseButtonDown(int button);
bool IsMouseButtonReleased(int button);
int GetTouchPointCount(void);
double __pointer(int which, int index);
void DrawLineEx(Vector2 start, Vector2 end, float thick, Color color);
void DrawLineBezier(Vector2 start, Vector2 end, float thick, Color color);
void DrawLineStrip(const Vector2 *points, int count, Color color);
void DrawCircleSector(Vector2 center, float radius, float start, float end, int segments, Color color);
void DrawCircleSectorLines(Vector2 center, float radius, float start, float end, int segments, Color color);
void DrawCircleGradient(int x, int y, float radius, Color inner, Color outer);
void DrawEllipse(int x, int y, float across, float down, Color color);
void DrawEllipseLines(int x, int y, float across, float down, Color color);
void DrawRing(Vector2 center, float inner, float outer, float start, float end, int segments, Color color);
void DrawRingLines(Vector2 center, float inner, float outer, float start, float end, int segments, Color color);
void DrawRectanglePro(Rectangle rec, Vector2 origin, float rotation, Color color);
void DrawRectangleGradientV(int x, int y, int width, int height, Color top, Color bottom);
void DrawRectangleGradientH(int x, int y, int width, int height, Color left, Color right);
void DrawRectangleLinesEx(Rectangle rec, float thick, Color color);
void DrawRectangleRounded(Rectangle rec, float roundness, int segments, Color color);
void DrawRectangleRoundedLinesEx(Rectangle rec, float roundness, int segments, float thick, Color color);
void DrawTriangle(Vector2 a, Vector2 b, Vector2 c, Color color);
void DrawTriangleLines(Vector2 a, Vector2 b, Vector2 c, Color color);
void DrawTriangleFan(const Vector2 *points, int count, Color color);
void DrawTriangleStrip(const Vector2 *points, int count, Color color);
void DrawPoly(Vector2 center, int sides, float radius, float rotation, Color color);
void DrawPolyLinesEx(Vector2 center, int sides, float radius, float rotation, float thick, Color color);
void DrawTextPro(Font font, const char *text, Vector2 position, Vector2 origin, float rotation, float size, float spacing, Color color);
int MeasureText(const char *text, int size);
void SetTextLineSpacing(int spacing);
`;

// the ones that are easier in C. Everything here that isn't static goes in raylib.h too
const raylibSource = `#include "raylib.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>
__attribute__((import_module("page"), import_name("frame"))) void __frame(void);
__attribute__((import_module("page"), import_name("wait"))) void __wait(double ms);
void EndDrawing(void) { __frame(); }
void WaitTime(double seconds) { __wait(seconds * 1000); }
void CloseWindow(void) {}
void SetWindowTitle(const char *title) {}
void SetConfigFlags(unsigned int flags) {}
void SetWindowState(unsigned int flags) {}
void ClearWindowState(unsigned int flags) {}
void ToggleFullscreen(void) {}
bool IsWindowResized(void) { return false; }
int GetRenderWidth(void) { return GetScreenWidth(); }
int GetRenderHeight(void) { return GetScreenHeight(); }
void EnableCursor(void) { ShowCursor(); }
void DisableCursor(void) { HideCursor(); }
void SetTraceLogLevel(int level) {}
void TraceLog(int level, const char *text, ...) {
  FILE *to = level > LOG_INFO ? stderr : stdout;
  va_list args;
  va_start(args, text);
  vfprintf(to, text, args);
  va_end(args);
  fputc('\\n', to);
}

static unsigned int seed;
void SetRandomSeed(unsigned int value) { seed = value ? value : 1; }
int GetRandomValue(int min, int max) {
  if (!seed) seed = (unsigned int)(GetTime() * 1000003) ^ 0x9e3779b9u;
  if (min > max) { int swap = min; min = max; max = swap; }
  seed ^= seed << 13;
  seed ^= seed >> 17;
  seed ^= seed << 5;
  return min + (int)(seed % ((unsigned int)(max - min) + 1));
}

bool IsKeyUp(int key) { return !IsKeyDown(key); }
bool IsMouseButtonUp(int button) { return !IsMouseButtonDown(button); }
int GetMouseX(void) { return (int)__pointer(0, 0); }
int GetMouseY(void) { return (int)__pointer(1, 0); }
Vector2 GetMousePosition(void) { return (Vector2){ __pointer(0, 0), __pointer(1, 0) }; }
Vector2 GetMouseDelta(void) { return (Vector2){ __pointer(2, 0), __pointer(3, 0) }; }
Vector2 GetMouseWheelMoveV(void) { return (Vector2){ __pointer(4, 0), __pointer(5, 0) }; }
float GetMouseWheelMove(void) { double x = __pointer(4, 0), y = __pointer(5, 0); return fabs(x) > fabs(y) ? x : y; }
Vector2 GetTouchPosition(int index) { return (Vector2){ __pointer(6, index), __pointer(7, index) }; }
int GetTouchX(void) { return (int)__pointer(6, 0); }
int GetTouchY(void) { return (int)__pointer(7, 0); }

Vector2 GetScreenToWorld2D(Vector2 at, Camera2D camera) {
  float a = -camera.rotation * DEG2RAD, x = (at.x - camera.offset.x) / camera.zoom, y = (at.y - camera.offset.y) / camera.zoom;
  return (Vector2){ x * cosf(a) - y * sinf(a) + camera.target.x, x * sinf(a) + y * cosf(a) + camera.target.y };
}
Vector2 GetWorldToScreen2D(Vector2 at, Camera2D camera) {
  float a = camera.rotation * DEG2RAD, x = (at.x - camera.target.x) * camera.zoom, y = (at.y - camera.target.y) * camera.zoom;
  return (Vector2){ x * cosf(a) - y * sinf(a) + camera.offset.x, x * sinf(a) + y * cosf(a) + camera.offset.y };
}

void DrawRectangleRec(Rectangle rec, Color color) { DrawRectanglePro(rec, (Vector2){ 0, 0 }, 0, color); }
void DrawRectangle(int x, int y, int width, int height, Color color) { DrawRectangleRec((Rectangle){ x, y, width, height }, color); }
void DrawRectangleV(Vector2 position, Vector2 size, Color color) { DrawRectangleRec((Rectangle){ position.x, position.y, size.x, size.y }, color); }
void DrawRectangleLines(int x, int y, int width, int height, Color color) { DrawRectangleLinesEx((Rectangle){ x, y, width, height }, 1, color); }
void DrawRectangleRoundedLines(Rectangle rec, float roundness, int segments, Color color) { DrawRectangleRoundedLinesEx(rec, roundness, segments, 1, color); }
void DrawPixel(int x, int y, Color color) { DrawRectangle(x, y, 1, 1, color); }
void DrawPixelV(Vector2 at, Color color) { DrawRectangleRec((Rectangle){ at.x, at.y, 1, 1 }, color); }
void DrawLineV(Vector2 start, Vector2 end, Color color) { DrawLineEx((Vector2){ start.x + 0.5f, start.y + 0.5f }, (Vector2){ end.x + 0.5f, end.y + 0.5f }, 1, color); }
void DrawLine(int x1, int y1, int x2, int y2, Color color) { DrawLineV((Vector2){ x1, y1 }, (Vector2){ x2, y2 }, color); }
void DrawCircle(int x, int y, float radius, Color color) { DrawEllipse(x, y, radius, radius, color); }
void DrawCircleV(Vector2 center, float radius, Color color) { DrawRing(center, 0, radius, 0, 360, 0, color); }
void DrawCircleLines(int x, int y, float radius, Color color) { DrawEllipseLines(x, y, radius, radius, color); }
void DrawCircleLinesV(Vector2 center, float radius, Color color) { DrawRingLines(center, 0, radius, 0, 360, 0, color); }
void DrawPolyLines(Vector2 center, int sides, float radius, float rotation, Color color) { DrawPolyLinesEx(center, sides, radius, rotation, 1, color); }

Font GetFontDefault(void) { return (Font){ 10, 224, 0 }; }
void DrawTextEx(Font font, const char *text, Vector2 position, float size, float spacing, Color color) { DrawTextPro(font, text, position, (Vector2){ 0, 0 }, 0, size, spacing, color); }
void DrawText(const char *text, int x, int y, int size, Color color) { DrawTextEx(GetFontDefault(), text, (Vector2){ x, y }, size, 1, color); }
Vector2 MeasureTextEx(Font font, const char *text, float size, float spacing) {
  int lines = 1;
  for (const char *c = text; *c; c++) if (*c == '\\n') lines++;
  return (Vector2){ MeasureText(text, (int)size), size * lines + 2 * (lines - 1) };
}
const char *TextFormat(const char *text, ...) {
  static char all[4][1024];
  static int next = 0;
  char *out = all[next++ % 4];
  va_list args;
  va_start(args, text);
  vsnprintf(out, 1024, text, args);
  va_end(args);
  return out;
}
void DrawFPS(int x, int y) { DrawText(TextFormat("%d FPS", GetFPS()), x, y, 20, LIME); }
unsigned int TextLength(const char *text) { return text ? strlen(text) : 0; }
bool TextIsEqual(const char *a, const char *b) { return a && b && !strcmp(a, b); }
int TextCopy(char *to, const char *from) { strcpy(to, from); return strlen(from); }
int TextToInteger(const char *text) { return atoi(text); }
float TextToFloat(const char *text) { return atof(text); }
const char *TextSubtext(const char *text, int position, int length) {
  int size = strlen(text);
  if (position < 0) position = 0;
  if (position > size) position = size;
  if (length < 0) length = 0;
  return TextFormat("%.*s", length, text + position);
}
const char *TextToUpper(const char *text) { char *out = (char *)TextFormat("%s", text); for (char *c = out; *c; c++) *c = toupper(*c); return out; }
const char *TextToLower(const char *text) { char *out = (char *)TextFormat("%s", text); for (char *c = out; *c; c++) *c = tolower(*c); return out; }

bool FileExists(const char *name) { FILE *file = fopen(name, "r"); if (file) fclose(file); return file != 0; }
char *LoadFileText(const char *name) {
  FILE *file = fopen(name, "r");
  if (!file) return 0;
  fseek(file, 0, SEEK_END);
  long size = ftell(file);
  fseek(file, 0, SEEK_SET);
  char *text = malloc(size + 1);
  text[fread(text, 1, size, file)] = 0;
  fclose(file);
  return text;
}
void UnloadFileText(char *text) { free(text); }

static float __near(float n, float low, float high) { return n < low ? low : n > high ? high : n; }
static int __byte(float n) { return (int)__near(n, 0, 255); }
Color Fade(Color color, float alpha) { color.a = __byte(color.a * __near(alpha, 0, 1)); return color; }
Color ColorAlpha(Color color, float alpha) { return Fade(color, alpha); }
int ColorToInt(Color color) { return color.r << 24 | color.g << 16 | color.b << 8 | color.a; }
Color GetColor(unsigned int hex) { return (Color){ hex >> 24 & 255, hex >> 16 & 255, hex >> 8 & 255, hex & 255 }; }
bool ColorIsEqual(Color a, Color b) { return ColorToInt(a) == ColorToInt(b); }
Vector4 ColorNormalize(Color color) { return (Vector4){ color.r / 255.0f, color.g / 255.0f, color.b / 255.0f, color.a / 255.0f }; }
Color ColorFromNormalized(Vector4 n) { return (Color){ __byte(n.x * 255), __byte(n.y * 255), __byte(n.z * 255), __byte(n.w * 255) }; }
Color ColorTint(Color a, Color b) { return (Color){ a.r * b.r / 255, a.g * b.g / 255, a.b * b.b / 255, a.a * b.a / 255 }; }
Color ColorLerp(Color a, Color b, float n) {
  n = __near(n, 0, 1);
  return (Color){ __byte(a.r + (b.r - a.r) * n), __byte(a.g + (b.g - a.g) * n), __byte(a.b + (b.b - a.b) * n), __byte(a.a + (b.a - a.a) * n) };
}
Color ColorBrightness(Color color, float n) {
  Color to = WHITE;
  if (n < 0) to = BLACK;
  to.a = color.a;
  return ColorLerp(color, to, fabs(n));
}
Color ColorContrast(Color color, float n) {
  float by = (1 + __near(n, -1, 1)) * (1 + __near(n, -1, 1));
  return (Color){ __byte((color.r - 127.5f) * by + 127.5f), __byte((color.g - 127.5f) * by + 127.5f), __byte((color.b - 127.5f) * by + 127.5f), color.a };
}
static int __hue(float n, float hue, float saturation, float value) {
  float k = fmod(n + hue / 60, 6);
  return __byte((value - value * saturation * __near(fmin(k, 4 - k), 0, 1)) * 255 + 0.5f);
}
Color ColorFromHSV(float hue, float saturation, float value) { return (Color){ __hue(5, hue, saturation, value), __hue(3, hue, saturation, value), __hue(1, hue, saturation, value), 255 }; }
Vector3 ColorToHSV(Color color) {
  float r = color.r / 255.0f, g = color.g / 255.0f, b = color.b / 255.0f, most = fmax(r, fmax(g, b)), range = most - fmin(r, fmin(g, b)), hue = 0;
  if (range > 0) hue = 60 * (most == r ? (g - b) / range : most == g ? 2 + (b - r) / range : 4 + (r - g) / range);
  return (Vector3){ hue < 0 ? hue + 360 : hue, most > 0 ? range / most : 0, most };
}

static float __far(float x, float y) { return x * x + y * y; }
bool CheckCollisionRecs(Rectangle a, Rectangle b) { return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y; }
bool CheckCollisionCircles(Vector2 a, float r1, Vector2 b, float r2) { return __far(a.x - b.x, a.y - b.y) <= (r1 + r2) * (r1 + r2); }
bool CheckCollisionCircleRec(Vector2 center, float radius, Rectangle rec) { return __far(center.x - __near(center.x, rec.x, rec.x + rec.width), center.y - __near(center.y, rec.y, rec.y + rec.height)) <= radius * radius; }
bool CheckCollisionPointRec(Vector2 at, Rectangle rec) { return at.x >= rec.x && at.x < rec.x + rec.width && at.y >= rec.y && at.y < rec.y + rec.height; }
bool CheckCollisionPointCircle(Vector2 at, Vector2 center, float radius) { return __far(at.x - center.x, at.y - center.y) <= radius * radius; }
bool CheckCollisionCircleLine(Vector2 center, float radius, Vector2 a, Vector2 b) {
  float x = b.x - a.x, y = b.y - a.y, all = __far(x, y), n = all > 0 ? __near(((center.x - a.x) * x + (center.y - a.y) * y) / all, 0, 1) : 0;
  return __far(center.x - a.x - n * x, center.y - a.y - n * y) <= radius * radius;
}
bool CheckCollisionPointLine(Vector2 at, Vector2 a, Vector2 b, int threshold) { return CheckCollisionCircleLine(at, threshold, a, b); }
bool CheckCollisionPointPoly(Vector2 at, const Vector2 *points, int count) {
  bool in = false;
  for (int i = 0, j = count - 1; i < count; j = i++)
    if ((points[i].y > at.y) != (points[j].y > at.y) && at.x < (points[j].x - points[i].x) * (at.y - points[i].y) / (points[j].y - points[i].y) + points[i].x) in = !in;
  return in;
}
bool CheckCollisionPointTriangle(Vector2 at, Vector2 a, Vector2 b, Vector2 c) {
  Vector2 all[3];
  all[0] = a;
  all[1] = b;
  all[2] = c;
  return CheckCollisionPointPoly(at, all, 3);
}
bool CheckCollisionLines(Vector2 a, Vector2 b, Vector2 c, Vector2 d, Vector2 *where) {
  float by = (d.y - c.y) * (b.x - a.x) - (d.x - c.x) * (b.y - a.y);
  if (by == 0) return false;
  float n = ((d.x - c.x) * (a.y - c.y) - (d.y - c.y) * (a.x - c.x)) / by, m = ((b.x - a.x) * (a.y - c.y) - (b.y - a.y) * (a.x - c.x)) / by;
  if (n < 0 || n > 1 || m < 0 || m > 1) return false;
  if (where) { where->x = a.x + n * (b.x - a.x); where->y = a.y + n * (b.y - a.y); }
  return true;
}
Rectangle GetCollisionRec(Rectangle a, Rectangle b) {
  float x = fmax(a.x, b.x), y = fmax(a.y, b.y), w = fmin(a.x + a.width, b.x + b.width) - x, h = fmin(a.y + a.height, b.y + b.height) - y;
  if (w <= 0 || h <= 0) return (Rectangle){ 0, 0, 0, 0 };
  return (Rectangle){ x, y, w, h };
}
`;

const raymath = `#pragma once
#include "raylib.h"
#include <math.h>
#define EPSILON 0.000001f
float Clamp(float value, float min, float max) { return value < min ? min : value > max ? max : value; }
float Lerp(float start, float end, float amount) { return start + amount * (end - start); }
float Normalize(float value, float start, float end) { return (value - start) / (end - start); }
float Remap(float value, float a, float b, float c, float d) { return (value - a) / (b - a) * (d - c) + c; }
float Wrap(float value, float min, float max) { return value - (max - min) * floor((value - min) / (max - min)); }
int FloatEquals(float a, float b) { return fabs(a - b) <= EPSILON * fmax(1, fmax(fabs(a), fabs(b))); }
Vector2 Vector2Zero(void) { return (Vector2){ 0, 0 }; }
Vector2 Vector2One(void) { return (Vector2){ 1, 1 }; }
Vector2 Vector2Add(Vector2 a, Vector2 b) { return (Vector2){ a.x + b.x, a.y + b.y }; }
Vector2 Vector2AddValue(Vector2 v, float add) { return (Vector2){ v.x + add, v.y + add }; }
Vector2 Vector2Subtract(Vector2 a, Vector2 b) { return (Vector2){ a.x - b.x, a.y - b.y }; }
Vector2 Vector2SubtractValue(Vector2 v, float sub) { return (Vector2){ v.x - sub, v.y - sub }; }
Vector2 Vector2Scale(Vector2 v, float by) { return (Vector2){ v.x * by, v.y * by }; }
Vector2 Vector2Multiply(Vector2 a, Vector2 b) { return (Vector2){ a.x * b.x, a.y * b.y }; }
Vector2 Vector2Divide(Vector2 a, Vector2 b) { return (Vector2){ a.x / b.x, a.y / b.y }; }
Vector2 Vector2Negate(Vector2 v) { return (Vector2){ -v.x, -v.y }; }
Vector2 Vector2Invert(Vector2 v) { return (Vector2){ 1 / v.x, 1 / v.y }; }
Vector2 Vector2Min(Vector2 a, Vector2 b) { return (Vector2){ fmin(a.x, b.x), fmin(a.y, b.y) }; }
Vector2 Vector2Max(Vector2 a, Vector2 b) { return (Vector2){ fmax(a.x, b.x), fmax(a.y, b.y) }; }
float Vector2DotProduct(Vector2 a, Vector2 b) { return a.x * b.x + a.y * b.y; }
float Vector2LengthSqr(Vector2 v) { return v.x * v.x + v.y * v.y; }
float Vector2Length(Vector2 v) { return sqrt(v.x * v.x + v.y * v.y); }
float Vector2DistanceSqr(Vector2 a, Vector2 b) { return (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y); }
float Vector2Distance(Vector2 a, Vector2 b) { return sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)); }
float Vector2Angle(Vector2 a, Vector2 b) { return atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y); }
float Vector2LineAngle(Vector2 start, Vector2 end) { return -atan2(end.y - start.y, end.x - start.x); }
Vector2 Vector2Normalize(Vector2 v) { float size = sqrt(v.x * v.x + v.y * v.y); if (size > 0) { v.x /= size; v.y /= size; } return v; }
Vector2 Vector2Lerp(Vector2 a, Vector2 b, float n) { return (Vector2){ a.x + n * (b.x - a.x), a.y + n * (b.y - a.y) }; }
Vector2 Vector2Reflect(Vector2 v, Vector2 normal) { float dot = v.x * normal.x + v.y * normal.y; return (Vector2){ v.x - 2 * normal.x * dot, v.y - 2 * normal.y * dot }; }
Vector2 Vector2Rotate(Vector2 v, float angle) { float c = cos(angle), s = sin(angle); return (Vector2){ v.x * c - v.y * s, v.x * s + v.y * c }; }
Vector2 Vector2MoveTowards(Vector2 v, Vector2 to, float most) {
  float x = to.x - v.x, y = to.y - v.y, far = sqrt(x * x + y * y);
  if (far == 0 || most >= 0 && far <= most) return to;
  return (Vector2){ v.x + x / far * most, v.y + y / far * most };
}
Vector2 Vector2Clamp(Vector2 v, Vector2 min, Vector2 max) { return (Vector2){ fmin(max.x, fmax(min.x, v.x)), fmin(max.y, fmax(min.y, v.y)) }; }
Vector2 Vector2ClampValue(Vector2 v, float min, float max) {
  float size = sqrt(v.x * v.x + v.y * v.y), by = size == 0 ? 1 : size < min ? min / size : size > max ? max / size : 1;
  return (Vector2){ v.x * by, v.y * by };
}
int Vector2Equals(Vector2 a, Vector2 b) { return FloatEquals(a.x, b.x) && FloatEquals(a.y, b.y); }
`.replace(/^(?=(float|int|Vector2) )/gm, "static inline ");

const raylibFiles = {
  "/usr/include/raylib.h": raylibTypes + raylibDrawn.replace(/^(.+?)(\w+)\(/gm, '__attribute__((import_module("raylib"), import_name("$2"))) $1$2(')
    + raylibSource.match(/^(?!static|__attribute__)\w.*?\)(?= \{)/gm).join(";\n") + ";\n#ifdef __cplusplus\n}\n#endif\n",
  "/usr/include/raymath.h": raymath,
  "/usr/lib/raylib.c": raylibSource,
};

const raylibKeys = { Quote: 39, Comma: 44, Minus: 45, Period: 46, Slash: 47, Semicolon: 59, Equal: 61, BracketLeft: 91, Backslash: 92, BracketRight: 93, Backquote: 96, Space: 32, ContextMenu: 348 };
for (const [from, codes] of [
  [256, "Escape Enter Tab Backspace Insert Delete ArrowRight ArrowLeft ArrowDown ArrowUp PageUp PageDown Home End"],
  [280, "CapsLock ScrollLock NumLock PrintScreen Pause"],
  [330, "NumpadDecimal NumpadDivide NumpadMultiply NumpadSubtract NumpadAdd NumpadEnter NumpadEqual"],
  [340, "ShiftLeft ControlLeft AltLeft MetaLeft ShiftRight ControlRight AltRight MetaRight"],
]) codes.split(" ").forEach((code, i) => raylibKeys[code] = from + i);
const raylibKey = code => raylibKeys[code] ?? (/^Key[A-Z]$/.test(code) ? code.charCodeAt(3) : /^Digit\d$/.test(code) ? code.charCodeAt(5) : /^Numpad\d$/.test(code) ? 320 + +code[6] : /^F\d+$/.test(code) ? 289 + +code.slice(1) : 0);

const raylibGame = pauses => {
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d"), text = new TextDecoder();
  const cursors = ["", "default", "text", "crosshair", "pointer", "ew-resize", "ns-resize", "nwse-resize", "nesw-resize", "move", "not-allowed"];
  let memory, view, bytes, drawing = false, depth = 0, gap = 2, exit = 256, closed = false, over = false, hidden = false, cursor = "";
  let step = 0, due = 0, last = 0, took = 0, fps = 0, start = performance.now();
  const keys = new Set(), touches = new Map();
  // what happened since the last frame, and what this frame gets to see
  const fresh = () => ({ pressed: new Set(), released: new Set(), again: new Set(), keys: [], chars: [], clicked: 0, let: 0, wheel: [0, 0] });
  let coming = fresh(), now = fresh(), buttons = 0, mouse = [0, 0], before = mouse, moved = mouse;

  const look = () => { if (view?.buffer !== memory()) { view = new DataView(memory()); bytes = new Uint8Array(memory()); } return view; };
  const read = (at, n) => { look(); const all = []; for (let i = 0; i < n; i++) all.push(view.getFloat32(at + i * 4, true)); return all; }; // Array.from is a lot slower
  const words = at => { look(); return at ? text.decode(bytes.subarray(at, bytes.indexOf(0, at))) : ""; };
  const colors = new Map();
  const color = at => {
    const n = look().getUint32(at, true);
    if (colors.size > 5000) colors.clear();
    if (!colors.has(n)) colors.set(n, `rgb(${n & 255} ${n >> 8 & 255} ${n >> 16 & 255} / ${(n >>> 24) / 255})`);
    return colors.get(n);
  };
  const fill = (c, path) => { pen.fillStyle = typeof c === "number" ? color(c) : c; pen.beginPath(); path(); pen.fill(); };
  const line = (c, thick, path) => { pen.strokeStyle = color(c); pen.lineWidth = thick; pen.beginPath(); path(); pen.stroke(); };
  const through = (p, close) => { for (let i = 0; i < p.length; i += 2) pen.lineTo(p[i], p[i + 1]); if (close) pen.closePath(); };
  const turn = Math.PI / 180;
  const ring = (at, inner, outer, a, b) => {
    const [x, y] = read(at, 2), whole = Math.abs(b - a) >= 360;
    if (outer <= 0) return;
    if (a > b) [a, b] = [b, a];
    pen.arc(x, y, outer, a * turn, b * turn);
    if (inner > 0) {
      if (whole) pen.moveTo(x + inner * Math.cos(b * turn), y + inner * Math.sin(b * turn));
      pen.arc(x, y, inner, b * turn, a * turn, true);
    } else if (!whole) pen.lineTo(x, y);
    pen.closePath();
  };
  const sides = (at, n, radius, rotation) => {
    const [x, y] = read(at, 2);
    n = Math.max(3, n);
    for (let i = 0; i < n; i++) { const a = (rotation + i * 360 / n) * turn; pen.lineTo(x + radius * Math.cos(a), y + radius * Math.sin(a)); }
    pen.closePath();
  };
  const round = (at, roundness, out = 0) => { const [x, y, w, h] = read(at, 4); if (w > 0 && h > 0) pen.roundRect(x - out, y - out, w + 2 * out, h + 2 * out, Math.min(1, Math.max(0, roundness)) * Math.min(w, h) / 2 + out); };
  const fade = (make, from, to) => { make.addColorStop(0, color(from)); make.addColorStop(1, color(to)); return make; };
  const fontOf = size => { pen.font = Math.max(1, size) + "px sans-serif"; };
  const save = () => { depth++; pen.save(); };
  const back = () => { if (depth) { depth--; pen.restore(); } };

  const at = e => { const box = canvas.getBoundingClientRect(); return [(e.clientX - box.left) * canvas.width / box.width, (e.clientY - box.top) * canvas.height / box.height]; };
  // the browser counts buttons in the same order as raylib
  const press = held => { coming.clicked |= held & ~buttons; coming.let |= buttons & ~held; buttons = held; };
  const open = () => {
    canvas.tabIndex = 0;
    canvas.style.touchAction = canvas.style.outline = "none";
    document.body.prepend(canvas);
    addEventListener("keydown", e => {
      const key = raylibKey(e.code), typing = !e.ctrlKey && !e.metaKey;
      if (typing && !e.altKey && !/^(F\d+|Escape)$/.test(e.code)) e.preventDefault(); // or the page scrolls, or Firefox starts searching
      if (typing && [...e.key].length === 1) coming.chars.push(e.key.codePointAt(0));
      if (!key) return;
      if (e.repeat) return void coming.again.add(key);
      keys.add(key);
      coming.pressed.add(key);
      coming.keys.push(key);
    });
    addEventListener("keyup", e => { const key = raylibKey(e.code); if (keys.delete(key)) coming.released.add(key); });
    addEventListener("blur", () => { keys.clear(); press(0); touches.clear(); });
    canvas.onpointerdown = canvas.onpointermove = canvas.onpointerup = canvas.onpointercancel = e => {
      const held = e.type === "pointercancel" ? 0 : e.buttons;
      if (e.type === "pointerdown") { canvas.setPointerCapture(e.pointerId); canvas.focus(); }
      if (e.isPrimary) { mouse = at(e); press(held); }
      if (held) touches.set(e.pointerId, at(e));
      else touches.delete(e.pointerId);
    };
    canvas.onpointerenter = () => { over = true; };
    canvas.onpointerleave = () => { over = false; };
    canvas.oncontextmenu = e => e.preventDefault();
    canvas.addEventListener("wheel", e => { e.preventDefault(); coming.wheel[0] -= Math.sign(e.deltaX); coming.wheel[1] -= Math.sign(e.deltaY); }, { passive: false });
    canvas.focus();
  };
  const size = (w, h) => { [canvas.width, canvas.height] = [w > 0 ? w : innerWidth, h > 0 ? h : innerHeight]; depth = 0; pen.fillRect(0, 0, canvas.width, canvas.height); };

  const does = {
    InitWindow(w, h) {
      if (!pauses) throw Error("raylib needs a newer browser. Update yours, then try again.");
      size(w, h);
      if (!canvas.isConnected) open();
      start = last = due = performance.now();
    },
    WindowShouldClose: () => closed,
    IsWindowReady: () => canvas.isConnected,
    IsWindowFocused: () => document.hasFocus(),
    SetWindowSize: size,
    GetScreenWidth: () => canvas.width,
    GetScreenHeight: () => canvas.height,
    ShowCursor() { hidden = false; canvas.style.cursor = cursor; },
    HideCursor() { hidden = true; canvas.style.cursor = "none"; },
    IsCursorHidden: () => hidden,
    IsCursorOnScreen: () => over,
    SetMouseCursor(n) { cursor = cursors[n] ?? ""; if (!hidden) canvas.style.cursor = cursor; },
    SetTargetFPS(n) { step = n > 0 ? 1000 / n : 0; },
    GetFrameTime: () => took,
    GetTime: () => (performance.now() - start) / 1000,
    GetFPS: () => Math.round(fps),
    ClearBackground(c) {
      pen.save();
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.globalCompositeOperation = "copy";
      pen.fillStyle = color(c);
      pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.restore();
    },
    BeginDrawing() { while (depth) back(); drawing = true; },
    BeginMode2D(at) {
      const [ox, oy, tx, ty, angle, zoom] = read(at, 6);
      save();
      pen.translate(ox, oy);
      pen.scale(zoom, zoom);
      pen.rotate(angle * turn);
      pen.translate(-tx, -ty);
    },
    EndMode2D: back,
    BeginScissorMode(x, y, w, h) {
      save();
      const was = pen.getTransform();
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.beginPath();
      pen.rect(x, y, w, h);
      pen.clip();
      pen.setTransform(was);
    },
    EndScissorMode: back,
    BeginBlendMode(mode) { save(); pen.globalCompositeOperation = ["source-over", "lighter", "multiply"][mode] ?? "source-over"; },
    EndBlendMode: back,

    IsKeyPressed: key => now.pressed.has(key),
    IsKeyPressedRepeat: key => now.again.has(key),
    IsKeyDown: key => keys.has(key),
    IsKeyReleased: key => now.released.has(key),
    GetKeyPressed: () => now.keys.shift() ?? 0,
    GetCharPressed: () => now.chars.shift() ?? 0,
    SetExitKey(key) { exit = key; },
    IsMouseButtonPressed: n => now.clicked >> n & 1,
    IsMouseButtonDown: n => buttons >> n & 1,
    IsMouseButtonReleased: n => now.let >> n & 1,
    GetTouchPointCount: () => touches.size,
    // the mouse, how far it moved, the wheel, then fingers
    __pointer: (which, i) => which < 2 ? mouse[which] : which < 4 ? moved[which - 2] : which < 6 ? now.wheel[which - 4] : [...touches.values()][i]?.[which - 6] ?? (i ? -1 : mouse[which - 6]),

    DrawLineEx: (a, b, thick, c) => line(c, thick, () => through([...read(a, 2), ...read(b, 2)])),
    DrawLineBezier: (a, b, thick, c) => line(c, thick, () => { const [x, y] = read(a, 2), [x2, y2] = read(b, 2), middle = (x + x2) / 2; pen.moveTo(x, y); pen.bezierCurveTo(middle, y, middle, y2, x2, y2); }),
    DrawLineStrip: (at, n, c) => line(c, 1, () => through(read(at, n * 2))),
    DrawCircleSector: (at, r, a, b, _, c) => fill(c, () => ring(at, 0, r, a, b)),
    DrawCircleSectorLines: (at, r, a, b, _, c) => line(c, 1, () => ring(at, 0, r, a, b)),
    DrawCircleGradient: (x, y, r, a, b) => { if (r > 0) fill(fade(pen.createRadialGradient(x, y, 0, x, y, r), a, b), () => pen.arc(x, y, r, 0, 2 * Math.PI)); },
    DrawEllipse: (x, y, w, h, c) => fill(c, () => w > 0 && h > 0 && pen.ellipse(x, y, w, h, 0, 0, 2 * Math.PI)),
    DrawEllipseLines: (x, y, w, h, c) => line(c, 1, () => w > 0 && h > 0 && pen.ellipse(x, y, w, h, 0, 0, 2 * Math.PI)),
    DrawRing: (at, inner, outer, a, b, _, c) => fill(c, () => ring(at, inner, outer, a, b)),
    DrawRingLines: (at, inner, outer, a, b, _, c) => line(c, 1, () => ring(at, inner, outer, a, b)),
    DrawRectanglePro(rec, origin, rotation, c) {
      const [x, y, w, h] = read(rec, 4), [ox, oy] = read(origin, 2);
      pen.fillStyle = color(c);
      if (!rotation) return pen.fillRect(x - ox, y - oy, w, h);
      pen.save();
      pen.translate(x, y);
      pen.rotate(rotation * turn);
      pen.fillRect(-ox, -oy, w, h);
      pen.restore();
    },
    DrawRectangleGradientV: (x, y, w, h, a, b) => fill(fade(pen.createLinearGradient(0, y, 0, y + h), a, b), () => pen.rect(x, y, w, h)),
    DrawRectangleGradientH: (x, y, w, h, a, b) => fill(fade(pen.createLinearGradient(x, 0, x + w, 0), a, b), () => pen.rect(x, y, w, h)),
    DrawRectangleLinesEx(rec, thick, c) {
      const [x, y, w, h] = read(rec, 4);
      thick = Math.min(thick, w / 2, h / 2);
      if (thick > 0) line(c, thick, () => pen.rect(x + thick / 2, y + thick / 2, w - thick, h - thick));
    },
    DrawRectangleRounded: (rec, roundness, _, c) => fill(c, () => round(rec, roundness)),
    DrawRectangleRoundedLinesEx: (rec, roundness, _, thick, c) => line(c, thick, () => round(rec, roundness, thick / 2)),
    DrawTriangle: (a, b, d, c) => fill(c, () => through([...read(a, 2), ...read(b, 2), ...read(d, 2)])),
    DrawTriangleLines: (a, b, d, c) => line(c, 1, () => through([...read(a, 2), ...read(b, 2), ...read(d, 2)], true)),
    DrawTriangleFan: (at, n, c) => fill(c, () => through(read(at, n * 2))),
    DrawTriangleStrip: (at, n, c) => { const p = read(at, n * 2); for (let i = 0; i + 6 <= p.length; i += 2) fill(c, () => through(p.slice(i, i + 6))); },
    DrawPoly: (at, n, r, rotation, c) => fill(c, () => sides(at, n, r, rotation)),
    DrawPolyLinesEx: (at, n, r, rotation, thick, c) => line(c, thick, () => sides(at, n, r - thick / 2, rotation)),
    DrawTextPro(_font, string, position, origin, rotation, size, _spacing, c) {
      const [x, y] = read(position, 2), [ox, oy] = read(origin, 2);
      pen.save();
      fontOf(size);
      pen.textBaseline = "top";
      pen.fillStyle = color(c);
      pen.translate(x, y);
      if (rotation) pen.rotate(rotation * turn);
      words(string).split("\n").forEach((l, i) => pen.fillText(l, -ox, i * (size + gap) - oy));
      pen.restore();
    },
    MeasureText(string, size) { fontOf(size); return Math.ceil(Math.max(...words(string).split("\n").map(l => pen.measureText(l).width))); },
    SetTextLineSpacing(n) { gap = n; },
  };

  return {
    does: from => { memory = from; return does; },
    get drawing() { return drawing; },
    // EndDrawing. Waits for the screen, then lets the program see what got pressed
    frame: () => new Promise(done => {
      drawing = false;
      const check = time => {
        if (time < due - 2) return requestAnimationFrame(check);
        due = Math.max(due + step, time - step);
        took = Math.max(0, time - last) / 1000;
        last = time;
        if (took) fps += (1 / took - fps) * (fps ? 0.1 : 1);
        [now, coming] = [coming, fresh()];
        moved = [mouse[0] - before[0], mouse[1] - before[1]];
        before = mouse;
        if (exit && now.pressed.has(exit)) closed = true;
        done();
      };
      requestAnimationFrame(check);
    }),
  };
};
