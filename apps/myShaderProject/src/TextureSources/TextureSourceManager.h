#pragma once

#include <memory>
#include <vector>
#include "ofMain.h"
#include "ITextureSource.h"

// Factory + Manager: 管理当前激活的纹理来源
// 负责决定“使用相机”还是“使用默认图片”
class TextureSourceManager {
public:
    using SourceCreator = std::function<std::unique_ptr<ITextureSource>()>;

    void setup(const string& fallbackImagePath = "tile.jpg");
    void update();

    ofTexture* getTexture();
    bool isReady() const;
    string getName() const;
    string getInfo() const;
    void drawPreview(float x, float y, float w, float h);

    void nextSource();
    int getSourceCount() const;
    int getCurrentIndex() const { return current; }

    // 工厂: 注册一个纹理来源构造器
    void registerSource(const string& name, SourceCreator creator);

private:
    void createSources();

    string fallbackPath;
    vector<pair<string, SourceCreator>> creators;
    vector<std::unique_ptr<ITextureSource>> sources;
    int current = 0;
};
