#include "BaseShaderProduct.h"

BaseShaderProduct::BaseShaderProduct(const string& fragPath, const string& vertPath)
    : fragPath(fragPath), vertPath(vertPath) {
}

void BaseShaderProduct::setup() {
    if (!shader.load(vertPath, fragPath)) {
        ofLogWarning("BaseShaderProduct") << "failed to load: " << fragPath;
    }
}

void BaseShaderProduct::draw(float w, float h, float time) {
    shader.begin();
    shader.setUniform1f("time", time);
    shader.setUniform1f("t", time);
    shader.setUniform2f("resolution", w, h);
    applyCustomUniforms();
    if (texture) {
        shader.setUniformTexture("iChannel0", *texture, 1);
    }
    ofDrawRectangle(0, 0, w, h);
    if (texture) {
        texture->unbind(1);
    }
    shader.end();
}

void BaseShaderProduct::applyCustomUniforms() {
    // default: no custom uniforms, subclasses may override
}

void BaseShaderProduct::reload() {
    setup();
}
