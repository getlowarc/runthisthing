// sin(time) goes back and forth between -1 and 1
void main() {
    vec2 middle = size / 2.0 + vec2(cos(time), sin(time)) * 50.0;
    float edge = length(gl_FragCoord.xy - middle) - (90.0 + sin(time * 2.0) * 30.0);

    vec3 back = vec3(0.1, 0.1, 0.25);
    vec3 circle = vec3(1.0, 0.6 + 0.3 * sin(time), 0.3);
    color = vec4(mix(circle, back, smoothstep(-1.0, 1.0, edge)), 1.0);
}
