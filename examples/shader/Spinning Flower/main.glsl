// atan turns a spot into an angle, so you can draw around the middle
void main() {
    vec2 spot = (gl_FragCoord.xy - size / 2.0) / 200.0;
    float far = length(spot);
    float angle = atan(spot.y, spot.x) + time * 0.5;

    float petals = 0.55 + 0.25 * cos(angle * 7.0);
    float shade = pow(clamp(1.0 - far, 0.0, 1.0), 0.5); // clamp keeps it from 0 to 1

    vec3 flower = mix(vec3(1.0, 0.3, 0.6), vec3(1.0, 0.8, 0.9), max(shade, 0.2));
    vec3 back = vec3(0.15, 0.4, 0.25) * min(1.2 - far * 0.4, 1.0);
    color = vec4(mix(flower, back, smoothstep(petals - 0.01, petals + 0.01, far)), 1.0);
    if (far < 0.18) color = vec4(1.0, 0.85, 0.2, 1.0);
}
