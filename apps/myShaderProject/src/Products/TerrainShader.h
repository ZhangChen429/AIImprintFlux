#pragma once

#include "BaseShaderProduct.h"

class TerrainShader : public BaseShaderProduct {
public:
    TerrainShader();
    string getName() const override { return "terrain"; }
};
