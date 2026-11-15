#pragma once

#include "BaseShaderProduct.h"

class RiverShader : public BaseShaderProduct {
public:
    RiverShader();
    string getName() const override { return "river"; }
};
