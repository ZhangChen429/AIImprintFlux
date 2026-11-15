#pragma once

#include "BaseShaderProduct.h"

class RiverDualFbmShader : public BaseShaderProduct {
public:
    RiverDualFbmShader();
    string getName() const override { return "riverDualFbm"; }
    std::vector<ShaderParamDef> getParamDefs() const override;

protected:
    void applyCustomUniforms() override;
};
