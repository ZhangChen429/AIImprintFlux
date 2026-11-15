#version 150

uniform float t;
uniform vec2 resolution;

out vec4 fragColor;

vec3 hsv(float h, float s, float v) {
    vec3 c = vec3(h, s, v);
    vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void main() {
    vec2 r = resolution;
    vec2 FC = gl_FragCoord.xy;

    float i = 0.0;
    float e = 0.0;
    float R = 0.0;
    float s = 0.0;
    vec3 q = vec3(0.0);
    vec3 p = vec3(0.0);
    vec3 d = vec3(FC.xy / r * 0.6 - vec2(0.3, -0.6), 0.5);

    q.z = -1.0;
    q.y = -1.0;

    vec4 o = vec4(0.0, 0.0, 0.0, 1.0);

    for (i = 0.0; i < 97.0; i++) {
        o.rgb += hsv(0.1, e, min(e * s, 1.0) / 95.0);
        s = 5.0;
        q += d * e * R * 0.4;
        p = q;
        R = length(p);
        p = vec3(
            log(R) - t * 0.5,
            exp(-p.z / R) + sin(t) * 0.07 + 0.2,
            atan(p.y, p.x)
        );

        p.y -= 1.0;
        e = p.y;

        for (s = 5.0; s < 1000.0; s += s) {
            e += dot(sin(p.zxx * s), vec3(0.4) - cos(p.yyz * s)) / s * 0.3;
        }
    }

    fragColor = o;
}
