void main() {
    vec2 spot = gl_FragCoord.xy / size;
    float wave = sin(spot.x * 10.0 + time) * 0.1;
    float line = step(spot.y, 0.5 + wave);

    color = vec4(line, spot.x, 0.6, 1.0);
}
