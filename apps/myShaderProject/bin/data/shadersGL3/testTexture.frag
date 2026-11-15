#version 150

uniform sampler2D iChannel0;
uniform vec2 resolution;

out vec4 fragColor;

void main() {
    // 用屏幕坐标生成 0~1 的 UV，翻转 Y 后直接采样纹理
    vec2 uv = gl_FragCoord.xy / resolution;
    uv.y = 1.0 - uv.y;

    // 输出纹理原色，不做任何 shading/gamma 处理
    vec3 col = texture(iChannel0, uv).rgb;

    fragColor = vec4(col, 1.0);
}
