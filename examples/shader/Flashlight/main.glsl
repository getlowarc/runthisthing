// Move your mouse. Hold it down for a bigger light
void main() {
    // bricks to look at
    vec2 brick = gl_FragCoord.xy / vec2(50.0, 25.0);
    if (mod(floor(brick.y), 2.0) > 0.5) brick.x += 0.5;
    vec2 part = fract(brick);
    float line = step(0.05, part.x) * step(0.1, part.y);
    vec3 wall = mix(vec3(0.75), vec3(0.75, 0.3, 0.2), line);

    vec2 at = mouse.xy == vec2(0.0) ? size / 2.0 : mouse.xy;
    float big = 100.0 + mouse.z * 100.0; // mouse.z is 1 while it's down
    float light = 1.0 - smoothstep(big * 0.4, big, distance(gl_FragCoord.xy, at));
    color = vec4(wall * (0.08 + light), 1.0);
}
