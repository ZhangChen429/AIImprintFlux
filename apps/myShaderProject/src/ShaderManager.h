#pragma once

#include <memory>
#include <utility>
#include <functional>
#include <unordered_map>
#include "ofMain.h"
#include "Products/IShaderProduct.h"

// Factory + Manager: 负责创建并管理所有 IShaderProduct
class ShaderManager {
public:
    using ProductCreator = std::function<std::unique_ptr<IShaderProduct>()>;

    void setup();
    void update();
    void draw(float w, float h);

    void togglePause();
    bool isPaused() const { return paused; }

    void next();
    void prev();
    void set(int index);
    void setByName(const string& name);
    int getCurrent() const { return current; }
    int size() const { return static_cast<int>(products.size()); }
    string getCurrentName() const;
    IShaderProduct* getCurrentProduct() const;
    void reload();

    void setTexture(ofTexture* tex);

    // 通用参数通道：key-value 由具体 Product 自行解析
    void setParams(const std::unordered_map<string, float>& params);

    // Factory: 注册一个 Shader Product 构造器
    void registerProduct(const string& name, ProductCreator creator);

private:
    void createProducts(); // 工厂方法：根据注册信息生成所有 Product
    void syncTexture();

    vector<pair<string, ProductCreator>> creators;             // 工厂注册表
    vector<std::unique_ptr<IShaderProduct>> products;               // 生成的 Product 实例
    int current = 0;
    ofTexture* texture = nullptr;

    float shaderTime = 0;
    bool paused = false;
};
