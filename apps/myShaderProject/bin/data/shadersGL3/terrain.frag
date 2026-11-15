#version 150

uniform float time;
uniform vec2 resolution;
uniform sampler2D iChannel0;

out vec4 fragColor;

// ============ 基础噪声函数 ============
// 简单的value noise(也可以换成Simplex,这里用hash+插值实现,依赖少)
float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    // smoothstep插值,比线性插值更自然
    vec2 u = f * f * (3.0 - 2.0 * f);

    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));

    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// ============ fBm:多倍频叠加,做出自然地形 ============
float fbm(vec2 p, int octaves) {
    float value = 0.0;
    float amplitude = 0.5;
    float frequency = 1.0;

    for (int i = 0; i < 8; i++) {
        if (i >= octaves) break;
        value += amplitude * noise(p * frequency);
        frequency *= 2.0;
        amplitude *= 0.5;
    }
    return value;
}

// ============ Domain Warping:让地形走向更自然,避免"一眼假"的噪声感 ============
float warpedHeight(vec2 p) {
    // 第一层warp:用噪声扰动采样坐标
    vec2 q = vec2(
        fbm(p + vec2(0.0, 0.0), 5),
        fbm(p + vec2(5.2, 1.3), 5)
    );

    // 第二层warp,叠加更复杂的地形细节(可选,增加山脊感)
    vec2 r = vec2(
        fbm(p + 4.0 * q + vec2(1.7, 9.2), 5),
        fbm(p + 4.0 * q + vec2(8.3, 2.8), 5)
    );

    return fbm(p + 4.0 * r, 6);
}

// ============ 主渲染函数 ============
void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;

    // 左半屏显示高度图,右半屏显示水域图,方便对比
    bool showWater = uv.x > 0.5;
    vec2 samplePos = vec2(uv.x < 0.5 ? uv.x * 2.0 : (uv.x - 0.5) * 2.0, uv.y);

    // 缩放坐标,控制地形"尺度"(数值越大,地形细节越密集)
    float scale = 3.0;
    vec2 p = samplePos * scale;

    // 计算高度值,归一化到[0,1]
    float height = warpedHeight(p);
    height = clamp(height, 0.0, 1.0);

    vec3 color;

    if (!showWater) {
        // ---- 高度图显示(灰度) ----
        color = vec3(height);

        // 可选:用颜色分层模拟真实地形配色(海洋-平原-山地-雪山)
        // 如果只需要纯灰度高度图给算法用,注释掉下面这段即可
        if (height < 0.35) {
            color = mix(vec3(0.0, 0.1, 0.4), vec3(0.1, 0.3, 0.6), height / 0.35); // 深海到浅海
        } else if (height < 0.4) {
            color = vec3(0.76, 0.7, 0.5); // 沙滩
        } else if (height < 0.65) {
            color = mix(vec3(0.2, 0.5, 0.15), vec3(0.4, 0.55, 0.2), (height - 0.4) / 0.25); // 平原到丘陵
        } else if (height < 0.85) {
            color = mix(vec3(0.4, 0.35, 0.3), vec3(0.5, 0.5, 0.5), (height - 0.65) / 0.2); // 山地
        } else {
            color = vec3(0.95); // 雪山
        }
    } else {
        // ---- 水域图显示(二值化) ----
        // 关键参数:海平面阈值,决定水域覆盖比例
        float seaLevel = 0.35;
        float water = height < seaLevel ? 1.0 : 0.0;

        // 加一点边缘平滑,避免锯齿(仅视觉效果,导出给算法用时建议保持硬阈值)
        float edge = smoothstep(seaLevel - 0.01, seaLevel + 0.01, height);
        water = 1.0 - edge;

        color = vec3(water); // 白色=水,黑色=陆地,可直接当二值图使用
    }

    // 中间画一条分割线方便对比
    if (abs(uv.x - 0.5) < 0.001) {
        color = vec3(1.0, 0.0, 0.0);
    }

    fragColor = vec4(color, 1.0);
}
