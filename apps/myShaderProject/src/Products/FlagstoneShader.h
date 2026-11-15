#pragma once

#include "BaseShaderProduct.h"

class FlagstoneShader : public BaseShaderProduct {
public:
    FlagstoneShader();
    string getName() const override { return "flagstone"; }
};
