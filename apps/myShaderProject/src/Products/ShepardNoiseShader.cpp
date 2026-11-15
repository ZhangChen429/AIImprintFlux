#include "ShepardNoiseShader.h"

ShepardNoiseShader::ShepardNoiseShader()
    : BaseShaderProduct("shadersGL3/shepardNoise.frag", "shadersGL3/shepardNoise.vert") {
}

std::vector<ShaderParamDef> ShepardNoiseShader::getParamDefs() const {
    return {
        { "texScale",   "Tex Scale",   ShaderParamType::Float, 1.0f,    2000.0f, 1500.0f },
        { "timeScale",  "Time Scale",  ShaderParamType::Float, 0.0f,    5.0f,    1.5f    },
        { "threshold",  "Threshold",   ShaderParamType::Float, 0.0f,    1.0f,    0.7f    },
        { "transition", "Transition",  ShaderParamType::Float, 0.0f,    1.0f,    0.1f    },
        { "harmonics",  "Harmonics",   ShaderParamType::Int,   1.0f,    50.0f,   20.0f   },
        { "uvOffsetX",  "UV Offset X", ShaderParamType::Float, -10.0f,  10.0f,   0.0f    },
        { "uvOffsetY",  "UV Offset Y", ShaderParamType::Float, -10.0f,  10.0f,   0.0f    },
    };
}

void ShepardNoiseShader::applyCustomUniforms() {
    auto getFloat = [&](const string& key, float defaultVal) -> float {
        auto it = params.find(key);
        return (it != params.end()) ? it->second : defaultVal;
    };

    shader.setUniform1f("texScale",    getFloat("texScale", 1500.0f));
    shader.setUniform1f("timeScale",   getFloat("timeScale", 1.5f));
    shader.setUniform1f("threshold",   getFloat("threshold", 0.7f));
    shader.setUniform1f("transition",  getFloat("transition", 0.1f));
    shader.setUniform1i("harmonics",   int(getFloat("harmonics", 20.0f)));
    shader.setUniform1f("uvOffsetX",   getFloat("uvOffsetX", 0.0f));
    shader.setUniform1f("uvOffsetY",   getFloat("uvOffsetY", 0.0f));
}
