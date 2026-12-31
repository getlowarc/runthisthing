// fract only keeps the part after the dot, so it starts over in every tile
void main() {
    vec2 tiles = gl_FragCoord.xy / size * 5.0;
    vec2 inside = fract(tiles) - 0.5; // 0, 0 is the middle of each one
    vec2 which = floor(tiles);

    // abs folds it over, which makes a diamond
    float diamond = abs(inside.x) + abs(inside.y);
    float wave = 0.3 + 0.15 * sin(time * 2.0 + which.x + which.y);

    vec3 a = vec3(0.1, 0.3, 0.6), b = vec3(1.0, 0.8, 0.3);
    if (mod(which.x + which.y, 2.0) > 0.5) b = vec3(1.0, 0.45, 0.4); // every other one
    color = vec4(mix(b, a, smoothstep(wave - 0.02, wave + 0.02, diamond)), 1.0);
}
