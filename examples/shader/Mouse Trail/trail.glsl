// It reads itself, so it gets what it drew last frame and makes it a little darker
uniform sampler2D trail;

void main() {
    color = texture(trail, gl_FragCoord.xy / size) * 0.98;

    // it goes around by itself until you move the mouse over it
    vec2 at = mouse.xy == vec2(0.0) ? size / 2.0 + vec2(cos(time * 2.0), sin(time * 3.0)) * 130.0 : mouse.xy;
    if (distance(gl_FragCoord.xy, at) < 12.0) color = vec4(1.0);
}
