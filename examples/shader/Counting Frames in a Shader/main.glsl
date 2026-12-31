// frame is a whole number, so it needs float() before you do math with it
void main() {
    int light = frame / 20 % 9; // the next light every 20 frames
    vec2 spot = gl_FragCoord.xy / size * 3.0;
    int here = int(spot.x) + int(spot.y) * 3;

    vec3 off = vec3(0.2), on = vec3(1.0, 0.85, 0.3);
    float circle = length(fract(spot) - 0.5);
    vec3 bulb = here == light ? on : off;
    bulb += 0.05 * sin(float(frame) * 0.1);
    color = vec4(mix(bulb, vec3(0.08), smoothstep(0.35, 0.37, circle)), 1.0);
}
