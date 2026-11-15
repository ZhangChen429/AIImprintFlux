#version 150

uniform float time;
uniform vec2 resolution;

out vec4 fragColor;

void main() {
    vec2 uv = (gl_FragCoord.xy / resolution) * 2.0 - 1.0;
    uv.x *= resolution.x / resolution.y;

    float d = length(uv);
    float circle = 1.0 - smoothstep(0.3, 0.32, d);

    vec3 color = 0.5 + 0.5 * cos(time + uv.xyx + vec3(0, 2, 4));
    fragColor = vec4(color * circle, circle);
}
