#pragma once

#include "ofMain.h"
#include <unordered_map>
#include <vector>

// 参数类型
enum class ShaderParamType {
    Float,
    Int
};

// Shader 可调参数描述
struct ShaderParamDef {
    string name;           // 传给 shader / map 的 key
    string label;          // GUI 显示名
    ShaderParamType type;
    float min = 0.0f;
    float max = 1.0f;
    float defaultValue = 0.0f;
};

// Abstract Product: 所有 Shader 产品的统一接口
class IShaderProduct {
public:
    virtual ~IShaderProduct() = default;

    virtual void setup() = 0;
    virtual void draw(float w, float h, float time) = 0;
    virtual void reload() = 0;
    virtual string getName() const = 0;

    virtual void setTexture(ofTexture* tex) = 0;

    // 通用多参数通道：由具体 Product 自行解析需要的 key
    virtual void setParams(const std::unordered_map<string, float>& params) {}

    // 返回本 shader 需要暴露给 GUI 的参数定义
    // 默认空表示不需要任何可调参数
    virtual std::vector<ShaderParamDef> getParamDefs() const { return {}; }
};
