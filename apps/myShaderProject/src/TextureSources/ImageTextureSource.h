#pragma once

#include "ITextureSource.h"

// Concrete Product: 静态图片纹理
class ImageTextureSource : public ITextureSource {
public:
    ImageTextureSource(const string& path);

    void setup() override;
    void update() override;

    bool isReady() const override;
    ofTexture* getTexture() override;
    string getName() const override { return "Image"; }
    string getInfo() const override;

    void drawPreview(float x, float y, float w, float h) override;

private:
    string path;
    ofImage image;
};
