#include "ShaderManager.h"

#include "Products/RiverShader.h"
#include "Products/RiverDualFbmShader.h"
#include "Products/TerrainShader.h"
#include "Products/FlagstoneShader.h"
#include "Products/LogTunnelShader.h"
#include "Products/ShepardNoiseShader.h"

void ShaderManager::setup() {
    // Factory: 注册所有 Shader Product 的构造器
    registerProduct("river",        []() { return std::make_unique<RiverShader>(); });
    registerProduct("riverDualFbm", []() { return std::make_unique<RiverDualFbmShader>(); });
    registerProduct("terrain",      []() { return std::make_unique<TerrainShader>(); });
    registerProduct("flagstone",    []() { return std::make_unique<FlagstoneShader>(); });
    registerProduct("logTunnel",    []() { return std::make_unique<LogTunnelShader>(); });
    registerProduct("shepardNoise", []() { return std::make_unique<ShepardNoiseShader>(); });

    createProducts();
    shaderTime = 0;
    paused = false;
}

void ShaderManager::update() {
    if (!paused) {
        shaderTime += ofGetLastFrameTime();
    }
}

void ShaderManager::togglePause() {
    paused = !paused;
    ofLogNotice("ShaderManager") << (paused ? "paused" : "resumed");
}

void ShaderManager::registerProduct(const string& name, ProductCreator creator) {
    creators.emplace_back(name, creator);
}

void ShaderManager::createProducts() {
    products.clear();
    for (auto& pair : creators) {
        auto product = pair.second();
        product->setup();
        products.push_back(std::move(product));
    }
    syncTexture();

    ofLogNotice("ShaderManager") << "loaded " << products.size() << " shader products";
    for (auto& p : products) {
        ofLogNotice("ShaderManager") << "  - " << p->getName();
    }
}

void ShaderManager::syncTexture() {
    for (auto& p : products) {
        p->setTexture(texture);
    }
}

void ShaderManager::draw(float w, float h) {
    if (products.empty()) return;
    products[current]->draw(w, h, shaderTime);
}

void ShaderManager::next() {
    if (products.empty()) return;
    current = (current + 1) % static_cast<int>(products.size());
    ofLogNotice("ShaderManager") << "switched to: " << products[current]->getName();
}

void ShaderManager::prev() {
    if (products.empty()) return;
    current = (current - 1 + static_cast<int>(products.size())) % static_cast<int>(products.size());
    ofLogNotice("ShaderManager") << "switched to: " << products[current]->getName();
}

void ShaderManager::set(int index) {
    if (index < 0 || index >= (int)products.size()) return;
    current = index;
}

void ShaderManager::setByName(const string& name) {
    for (int i = 0; i < (int)products.size(); ++i) {
        if (products[i]->getName() == name) {
            current = i;
            ofLogNotice("ShaderManager") << "set to: " << name;
            return;
        }
    }
    ofLogWarning("ShaderManager") << "shader product not found: " << name;
}

string ShaderManager::getCurrentName() const {
    if (products.empty()) return "";
    return products[current]->getName();
}

IShaderProduct* ShaderManager::getCurrentProduct() const {
    if (products.empty()) return nullptr;
    return products[current].get();
}

void ShaderManager::reload() {
    createProducts();
}

void ShaderManager::setTexture(ofTexture* tex) {
    texture = tex;
    syncTexture();
}

void ShaderManager::setParams(const std::unordered_map<string, float>& params) {
    for (auto& p : products) {
        p->setParams(params);
    }
}
