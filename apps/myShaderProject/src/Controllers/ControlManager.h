#pragma once

#include "ofMain.h"
#include "ofxGui.h"
#include "ofJson.h"
#include "../ShaderState.h"
#include "../ShaderManager.h"
#include "../TextureSources/TextureSourceManager.h"

// 总控制器：状态机 + GUI + 输入 + 参数同步 + 中键 UV 精细化偏移
class ControlManager {
public:
    void setup(ShaderManager* shaderManager,
               TextureSourceManager* textureSourceManager,
               ofImage* noiseImage);
    void update();
    void draw();

    void keyPressed(int key);
    void keyReleased(int key);
    void mouseMoved(int x, int y);
    void mouseDragged(int x, int y, int button);
    void mousePressed(int x, int y, int button);
    void mouseReleased(int x, int y, int button);
    void mouseScrolled(int x, int y, float scrollX, float scrollY);
    void windowResized(int w, int h);

    ShaderState getCurrentState() const { return currentState; }

private:
    void applyState();
    bool cameraPreviewVisible() const;
    bool usesNoiseTexture() const;

    // 动态 GUI：根据当前 Product 的参数定义重建
    void rebuildGuiForCurrentState();
    void saveCurrentParams();
    void loadParamsForState(ShaderState state);

    // Preset 保存/加载（文件夹形式：shader 源文件 + 参数 JSON + 渲染预览 PNG）
    void savePresetFolder();
    void loadPresetFolder();
    void finishPendingPresetSave();
    ofJson currentStateToJson(const string& name = "Preset") const;
    void applyParamsFromJson(const ofJson& json);
    string shaderStateToString(ShaderState state) const;
    ShaderState shaderStateFromString(const string& str) const;

    bool copyShaderFiles(const string& srcDir, const string& dstDir,
                         const string& shaderName, bool overwrite);

    // 外部系统指针
    ShaderManager* shaderManager = nullptr;
    TextureSourceManager* textureSourceManager = nullptr;
    ofImage* noiseImage = nullptr;

    // 状态机
    ShaderState currentState = ShaderState::RIVER;

    // GUI：动态参数容器
    ofxPanel gui;
    std::list<ofParameter<float>> floatParams;
    std::list<ofParameter<int>>   intParams;
    std::unordered_map<string, float> currentParamValues;

    // 每个状态独立的参数快照
    std::map<ShaderState, std::unordered_map<string, float>> stateParams;

    // 中键 UV 精细化偏移状态
    bool uvDragging = false;
    int uvLastX = 0;
    int uvLastY = 0;
    float uvSensitivity = 0.0005f;

    // 保存 Preset 的延迟状态：需在下一帧 draw 中截屏
    string pendingPresetFolder;
    string pendingPresetShaderName;
};
