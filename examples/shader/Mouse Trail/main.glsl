// This one only shows what trail.glsl drew, in color
uniform sampler2D trail;

void main() {
    float bright = texture(trail, gl_FragCoord.xy / size).r;
    color = vec4(mix(vec3(0.05, 0.05, 0.15), vec3(0.3, 0.9, 1.0), bright), 1.0);
}
