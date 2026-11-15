#version 150

uniform float time;
uniform float texScale;
uniform float timeScale;
uniform float threshold;
uniform float transition;
uniform int   harmonics;
uniform float uvOffsetX;
uniform float uvOffsetY;
uniform vec2 resolution;
uniform sampler2D iChannel0;

out vec4 fragColor;

// based on https://www.shadertoy.com/view/ltjXWW

#define L  20.
#define R(a) mat2(cos(a),sin(a),-sin(a),cos(a)) // rot
float T;
#define B(u) ( 1. - abs( 2.* texture(iChannel0, (u)/texScale + vec2(uvOffsetX, uvOffsetY) ).r - 1.) )

float N(vec2 u) {
    mat2 M = R(1.7);
    float v = 0., t = 0.;
    for (int i = 0; i < 20; i++) {
        if (i >= harmonics) break;
        float fi = float(i);
        float k = mod(fi - T, L);
        float a = 1.0 - cos(6.28 * k / L);
        float s = exp2(k);
        v += a / s * B(M * u * s);
        t += a / s;
        M *= M;
    }
    return v / t;
}

void main() {
    vec2 R = resolution.xy;
    vec2 U = (gl_FragCoord.xy - 0.5 * R) / R.y;
    T = timeScale * time;
    float e = transition;

    fragColor = vec4( sqrt(smoothstep(threshold - e, threshold + e, N(U))) );
}
