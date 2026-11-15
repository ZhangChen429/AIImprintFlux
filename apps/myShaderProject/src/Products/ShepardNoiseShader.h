#pragma once

#include "BaseShaderProduct.h"

class ShepardNoiseShader : public BaseShaderProduct {
public:
    ShepardNoiseShader();
    string getName() const override { return "shepardNoise"; }
    std::vector<ShaderParamDef> getParamDefs() const override;

protected:
    void applyCustomUniforms() override;
};
