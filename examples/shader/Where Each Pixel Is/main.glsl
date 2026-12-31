// More red to the right, and more green going up
void main() {
    vec2 spot = gl_FragCoord.xy / size; // from 0 to 1, wherever this pixel is
    color = vec4(spot.x, spot.y, 0.5, 1.0);
}
