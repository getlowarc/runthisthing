// A number from 0 to 1 that looks random, but is always the same for the same spot
float random(vec2 spot) {
    return fract(sin(dot(spot, vec2(12.99, 78.23))) * 43758.55);
}

// Smooth random numbers. It mixes the four corners around the spot
float noise(vec2 spot) {
    vec2 corner = floor(spot);
    vec2 part = smoothstep(0.0, 1.0, fract(spot));
    float bottom = mix(random(corner), random(corner + vec2(1.0, 0.0)), part.x);
    float top = mix(random(corner + vec2(0.0, 1.0)), random(corner + vec2(1.0, 1.0)), part.x);
    return mix(bottom, top, part.y);
}
