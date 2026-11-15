#version 150

uniform float time;
uniform vec2 resolution;
uniform sampler2D iChannel0;

out vec4 fragColor;

// ============ 可调参数(直接改这里的数值,不需要UI) ============
const float SCALE        = 6.0;   // 地形整体缩放,越大河流越长/越密
const int   OCTAVES       = 5;     // fbm层数,越多细节越丰富(性能开销也越大)
const float RIVER_WIDTH   = 0.15;  // 河流基础宽度
const float RIVER_WIGGLE  = 1.2;   // 河流蜿蜒幅度,越大转弯越夸张
const int   SHOW_MODE     = 2;     // 0=只显示高度图, 1=只显示水域图, 2=左右分屏对比

// ============ 基础噪声函数 ============
float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// 一维噪声,专门给河流走向用
float noise1D(float x) {
    float i = floor(x);
    float f = fract(x);
    float u = f * f * (3.0 - 2.0 * f);
    return mix(hash(vec2(i, 0.0)), hash(vec2(i + 1.0, 0.0)), u);
}

float fbm1D(float x, int oct) {
    float value = 0.0;
    float amplitude = 0.5;
    float frequency = 1.0;
    for (int i = 0; i < 8; i++) {
        if (i >= oct) break;
        value += amplitude * noise1D(x * frequency);
        frequency *= 2.0;
        amplitude *= 0.5;
    }
    return value;
}

float fbm(vec2 p, int oct) {
    float value = 0.0;
    float amplitude = 0.5;
    float frequency = 1.0;
    for (int i = 0; i < 8; i++) {
        if (i >= oct) break;
        value += amplitude * noise(p * frequency);
        frequency *= 2.0;
        amplitude *= 0.5;
    }
    return value;
}

// 采样Noise.png作为河流/地形的基底扰动
float texNoise(vec2 p) {
    return texture(iChannel0, p * 0.05).r;
}

// ============ 河流中心线:核心函数,决定河流走向 ============
float riverCenterline(float t) {
    float bigBend   = fbm1D(t * 0.5, 3) - 0.5;
    float smallBend = (fbm1D(t * 2.0 + 17.0, 3) - 0.5) * 0.3;
    return (bigBend + smallBend) * RIVER_WIGGLE;
}

// 河流宽度沿程变化(下游变宽,模拟入海口/三角洲)
float riverWidthAt(float tNorm) {
    float widen = smoothstep(0.7, 1.0, tNorm);
    return RIVER_WIDTH * (1.0 + widen * 2.0);
}

// ============ 高度场:河流附近地形自然下凹 ============
float terrainHeight(vec2 p) {
    float base = fbm(p * 0.5, OCTAVES) * 0.5 + 0.3;

    // 用Noise.png扰动地形基底,让平原/河岸更自然
    base += (texNoise(p) - 0.5) * 0.2;

    float t = p.x;
    float centerY = riverCenterline(t);
    float distToRiver = abs(p.y - centerY);
    float width = riverWidthAt(t / 10.0);

    float valley = smoothstep(width * 3.0, 0.0, distToRiver) * 0.4;

    return clamp(base - valley, 0.0, 1.0);
}

// ============ 水域判定:基于到河流中心线的距离 ============
float isWater(vec2 p) {
    float t = p.x;
    float centerY = riverCenterline(t);
    float width = riverWidthAt(t / 10.0);

    // 用Noise.png扰动河岸边缘,产生不规则的河岸线
    float edgeNoise = (texNoise(p * 2.0) - 0.5) * width * 0.6;
    float distToRiver = abs(p.y - centerY + edgeNoise);

    return 1.0 - smoothstep(width * 0.8, width, distToRiver);
}

// ============ 入口函数 ============
void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;

    bool splitView = (SHOW_MODE == 2);
    bool waterSide = splitView ? (uv.x > 0.5) : (SHOW_MODE == 1);

    vec2 samplePos = splitView
        ? vec2(uv.x < 0.5 ? uv.x * 2.0 : (uv.x - 0.5) * 2.0, uv.y)
        : uv;

    vec2 p = vec2(samplePos.x * SCALE, (samplePos.y - 0.5) * SCALE);

    vec3 color;

    if (!waterSide) {
        float height = terrainHeight(p);
        color = vec3(height);
    } else {
        float water = isWater(p);
        color = vec3(water);
    }

    if (splitView && abs(uv.x - 0.5) < 0.0015) {
        color = vec3(1.0, 0.0, 0.0);
    }

    fragColor = vec4(color, 1.0);
}
