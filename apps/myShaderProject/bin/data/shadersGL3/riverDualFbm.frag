#version 150

uniform float time;
uniform vec2 resolution;
uniform sampler2D iChannel0;

// River parameters exposed through the GUI
uniform float riverScale      = 1.35;
uniform float riverLevel      = 0.34;
uniform float minRiverWidth   = 0.022;
uniform float maxRiverWidth   = 0.040;
uniform float warpScale       = 0.45;
uniform float warpStrength    = 0.45;
uniform float smoothingRadius = 0.08;

out vec4 fragColor;

#define TIME (time * 0.05)

mat2 rotationMatrix(float angle)
{
    float c = cos(angle);
    float s = sin(angle);

    return mat2(c, -s, s, c);
}

float noiseTexture(vec2 p)
{
    return texture(iChannel0, p * 0.01).x;
}

// Turbulent/ridged FBM from the original shader.
float fbm(vec2 p)
{
    float amplitudeDivider = 2.0;
    float value = 0.0;

    for (float i = 1.0; i < 6.0; i++)
    {
        float n = noiseTexture(p);

        value += abs((n - 0.5) * 2.0)
               / amplitudeDivider;

        amplitudeDivider *= 2.0;
        p *= 2.0;
    }

    return value;
}

// Two FBM calls displace the domain.
float dualFbm(vec2 p)
{
    vec2 p2 = p * warpScale;

    vec2 displacement = vec2(
        fbm(p2 - TIME * 1.6),
        fbm(p2 + TIME * 1.7)
    );

    displacement = (displacement - 0.5) * warpStrength;

    p += displacement;

    return fbm(
        rotationMatrix(TIME * 0.2) * p
    );
}

// Convert the noise field into a river.
float riverFromNoise(vec2 p)
{
    float field = dualFbm(p * riverScale);

    float distanceToRiver = abs(field - riverLevel);

    // Low-frequency modulation creates varying river width.
    float widthNoise = dualFbm(
        p * 0.55 + vec2(17.3, 8.1)
    );

    float riverWidth = mix(minRiverWidth, maxRiverWidth, widthNoise);

    // Anti-aliasing / smoothing based on the noise derivative.
    float aa = fwidth(field) * smoothingRadius;

    return 1.0 - smoothstep(
        riverWidth,
        riverWidth + aa,
        distanceToRiver
    );
}

void main()
{
    vec2 p =
        (2.0 * gl_FragCoord.xy - resolution.xy)
        / resolution.y;

    float river = riverFromNoise(p);

    vec3 landColor = vec3(0.86, 0.86, 0.84);
    vec3 riverColor = vec3(0.04, 0.32, 0.68);

    vec3 color = mix(
        landColor,
        riverColor,
        river
    );

    fragColor = vec4(color, 1.0);
}
