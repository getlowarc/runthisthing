// noise is in lib/noise.glsl
#include "lib/noise.glsl"

void main() {
    vec2 spot = gl_FragCoord.xy / 90.0 + vec2(time * 0.3, 0.0);

    // big clouds, then smaller and smaller bits on top
    float cloud = 0.0, strong = 0.5;
    for (int i = 0; i < 5; i++) {
        cloud += noise(spot) * strong;
        spot *= 2.0;
        strong *= 0.5;
    }

    vec3 sky = mix(vec3(0.65, 0.85, 1.0), vec3(0.2, 0.5, 0.9), gl_FragCoord.y / size.y);
    color = vec4(mix(sky, vec3(1.0), smoothstep(0.45, 0.75, cloud)), 1.0);
}
