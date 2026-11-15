#pragma once

#include "IShaderProduct.h"

// Base Product: 封装通用 shader 加载/绘制逻辑
class BaseShaderProduct : public IShaderProduct {
public:
    BaseShaderProduct(const string& fragPath, const string& vertPath);

    void setup() override;
    void draw(float w, float h, float time) override;
    void reload() override;

    void setTexture(ofTexture* tex) override { texture = tex; }
    void setParams(const std::unordered_map<string, float>& params) override { this->params = params; }

protected:
    virtual void applyCustomUniforms();

    string fragPath;
    string vertPath;
    ofShader shader;
    ofTexture* texture = nullptr;

    std::unordered_map<string, float> params;
};
