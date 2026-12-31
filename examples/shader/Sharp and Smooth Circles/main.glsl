// The left one uses if. The right one blends its edge
void main() {
    vec4 blue = vec4(0.0, 0.47, 1.0, 1.0);
    vec4 white = vec4(1.0);

    if (gl_FragCoord.x < size.x / 2.0) {
        float edge = length(gl_FragCoord.xy - vec2(100.0, 200.0)) - 70.0;
        color = white;
        if (edge < 0.0) color = blue;
    } else {
        float edge = length(gl_FragCoord.xy - vec2(300.0, 200.0)) - 70.0;
        color = mix(blue, white, smoothstep(-12.0, 12.0, edge)); // try -1.0 and 1.0
    }
}
