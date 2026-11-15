#pragma once

#include "ofMain.h"

// Abstract Product: 纹理来源统一接口
class ITextureSource {
public:
    virtual ~ITextureSource() = default;

    virtual void setup() = 0;
    virtual void update() = 0;

    virtual bool isReady() const = 0;
    virtual ofTexture* getTexture() = 0;
    virtual string getName() const = 0;
    virtual string getInfo() const = 0;

    virtual void drawPreview(float x, float y, float w, float h) = 0;
};
