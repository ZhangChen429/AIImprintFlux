#include "RiverDualFbmShader.h"

RiverDualFbmShader::RiverDualFbmShader()
    : BaseShaderProduct("shadersGL3/riverDualFbm.frag", "shadersGL3/riverDualFbm.vert") {
}

std::vector<ShaderParamDef> RiverDualFbmShader::getParamDefs() const {
    return {
        { "riverScale",      "River Scale",      ShaderParamType::Float, 0.1f,  5.0f,  1.35f  },
        { "riverLevel",      "River Level",      ShaderParamType::Float, 0.0f,  1.0f,  0.34f  },
        { "minRiverWidth",   "Min River Width",  ShaderParamType::Float, 0.0f,  0.2f,  0.022f },
        { "maxRiverWidth",   "Max River Width",  ShaderParamType::Float, 0.0f,  0.2f,  0.040f },
        { "warpScale",       "Warp Scale",       ShaderParamType::Float, 0.0f,  2.0f,  0.45f  },
        { "warpStrength",    "Warp Strength",    ShaderParamType::Float, 0.0f,  2.0f,  0.45f  },
        { "smoothingRadius", "Smoothing Radius", ShaderParamType::Float, 0.0f,  2.0f,  0.08f  },
    };
}

void RiverDualFbmShader::applyCustomUniforms() {
    auto getFloat = [&](const string& key, float defaultVal) -> float {
        auto it = params.find(key);
        return (it != params.end()) ? it->second : defaultVal;
    };

    shader.setUniform1f("riverScale",      getFloat("riverScale",      1.35f));
    shader.setUniform1f("riverLevel",      getFloat("riverLevel",      0.34f));
    shader.setUniform1f("minRiverWidth",   getFloat("minRiverWidth",   0.022f));
    shader.setUniform1f("maxRiverWidth",   getFloat("maxRiverWidth",   0.040f));
    shader.setUniform1f("warpScale",       getFloat("warpScale",       0.45f));
    shader.setUniform1f("warpStrength",    getFloat("warpStrength",    0.45f));
    shader.setUniform1f("smoothingRadius", getFloat("smoothingRadius", 0.08f));
}
