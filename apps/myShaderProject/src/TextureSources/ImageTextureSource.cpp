#include "ImageTextureSource.h"

ImageTextureSource::ImageTextureSource(const string& path)
    : path(path) {
}

void ImageTextureSource::setup() {
    if (image.load(path)) {
        image.getTexture().setTextureWrap(GL_REPEAT, GL_REPEAT);
        ofLogNotice("ImageTextureSource") << "Loaded " << path;
    } else {
        ofLogWarning("ImageTextureSource") << "Failed to load " << path;
    }
}

void ImageTextureSource::update() {
    // 静态图片无需每帧更新
}

bool ImageTextureSource::isReady() const {
    return image.isAllocated();
}

ofTexture* ImageTextureSource::getTexture() {
    if (!isReady()) return nullptr;
    return &image.getTexture();
}

string ImageTextureSource::getInfo() const {
    return "Image: " + path;
}

void ImageTextureSource::drawPreview(float x, float y, float w, float h) {
    if (isReady()) {
        image.draw(x, y, w, h);
    }
}
