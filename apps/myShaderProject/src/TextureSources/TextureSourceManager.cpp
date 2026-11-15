#include "TextureSourceManager.h"
#include "CameraTextureSource.h"
#include "ImageTextureSource.h"

void TextureSourceManager::setup(const string& fallbackImagePath) {
    fallbackPath = fallbackImagePath;

    // 工厂: 注册两种纹理来源
    registerSource("camera", []() { return std::make_unique<CameraTextureSource>(); });
    registerSource("image", [this]() { return std::make_unique<ImageTextureSource>(fallbackPath); });

    createSources();
}

void TextureSourceManager::registerSource(const string& name, SourceCreator creator) {
    creators.emplace_back(name, creator);
}

void TextureSourceManager::createSources() {
    sources.clear();
    for (auto& pair : creators) {
        auto source = pair.second();
        source->setup();
        sources.push_back(std::move(source));
    }

    // 默认优先尝试相机; 如果相机未就绪, 自动切换到图片
    current = 0;
    if (!sources.empty() && !sources[current]->isReady()) {
        nextSource();
    }

    ofLogNotice("TextureSourceManager") << "active source: " << getName();
}

void TextureSourceManager::update() {
    for (auto& s : sources) {
        s->update();
    }
}

ofTexture* TextureSourceManager::getTexture() {
    if (sources.empty()) return nullptr;
    return sources[current]->getTexture();
}

bool TextureSourceManager::isReady() const {
    if (sources.empty()) return false;
    return sources[current]->isReady();
}

string TextureSourceManager::getName() const {
    if (sources.empty()) return "None";
    return sources[current]->getName();
}

string TextureSourceManager::getInfo() const {
    if (sources.empty()) return "No source";
    return sources[current]->getInfo();
}

void TextureSourceManager::drawPreview(float x, float y, float w, float h) {
    if (!sources.empty()) {
        sources[current]->drawPreview(x, y, w, h);
    }
}

void TextureSourceManager::nextSource() {
    if (sources.empty()) return;
    int start = current;
    do {
        current = (current + 1) % sources.size();
    } while (current != start && !sources[current]->isReady());

    ofLogNotice("TextureSourceManager") << "switched to: " << getName();
}

int TextureSourceManager::getSourceCount() const {
    return (int)sources.size();
}
