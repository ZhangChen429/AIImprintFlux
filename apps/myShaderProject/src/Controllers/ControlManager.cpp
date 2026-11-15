#include "ControlManager.h"

void ControlManager::setup(ShaderManager* sm,
                           TextureSourceManager* tsm,
                           ofImage* noise) {
    shaderManager = sm;
    textureSourceManager = tsm;
    noiseImage = noise;

    applyState();
}

void ControlManager::update() {
    shaderManager->update();

    // 从动态 GUI 读取当前参数
    std::unordered_map<string, float> params;
    for (auto& p : floatParams) {
        params[p.getName()] = p.get();
    }
    for (auto& p : intParams) {
        params[p.getName()] = float(p.get());
    }

    currentParamValues = params;
    stateParams[currentState] = params;

    shaderManager->setParams(params);
}

void ControlManager::applyState() {
    // 保存旧状态参数
    saveCurrentParams();

    switch (currentState) {
        case ShaderState::RIVER:
            shaderManager->setByName("river");
            break;
        case ShaderState::RIVER_DUAL_FBM:
            shaderManager->setByName("riverDualFbm");
            break;
        case ShaderState::TERRAIN:
            shaderManager->setByName("terrain");
            break;
        case ShaderState::FLAGSTONE:
            shaderManager->setByName("flagstone");
            break;
        case ShaderState::LOG_TUNNEL:
            shaderManager->setByName("logTunnel");
            break;
        case ShaderState::SHEPARD_NOISE:
            shaderManager->setByName("shepardNoise");
            break;
        default:
            currentState = ShaderState::RIVER;
            shaderManager->setByName("river");
            break;
    }

    // 使用 Noise.png 作为 iChannel0 的状态
    if (usesNoiseTexture()) {
        if (noiseImage && noiseImage->isAllocated()) {
            shaderManager->setTexture(&noiseImage->getTexture());
        }
    } else {
        if (textureSourceManager) {
            ofTexture* tex = textureSourceManager->getTexture();
            if (tex) {
                shaderManager->setTexture(tex);
            }
        }
    }

    // 加载新状态参数并重建 GUI
    loadParamsForState(currentState);
    rebuildGuiForCurrentState();
}

bool ControlManager::cameraPreviewVisible() const {
    return !usesNoiseTexture()
        && textureSourceManager
        && textureSourceManager->getName() == "Camera";
}

bool ControlManager::usesNoiseTexture() const {
    return currentState == ShaderState::RIVER
        || currentState == ShaderState::RIVER_DUAL_FBM
        || currentState == ShaderState::SHEPARD_NOISE;
}

void ControlManager::rebuildGuiForCurrentState() {
    gui.clear();
    floatParams.clear();
    intParams.clear();

    auto* product = shaderManager->getCurrentProduct();
    if (!product) {
        gui.setup("Shader Settings");
        return;
    }

    auto defs = product->getParamDefs();
    if (defs.empty()) {
        gui.setup("Shader Settings");
        return;
    }

    gui.setup(product->getName() + " Settings");

    for (const auto& def : defs) {
        float value = def.defaultValue;
        auto it = currentParamValues.find(def.name);
        if (it != currentParamValues.end()) {
            value = it->second;
        }

        if (def.type == ShaderParamType::Float) {
            ofParameter<float> param;
            param.set(def.name, ofClamp(value, def.min, def.max), def.min, def.max);
            floatParams.push_back(param);
            gui.add(floatParams.back());
        } else if (def.type == ShaderParamType::Int) {
            ofParameter<int> param;
            param.set(def.name, int(ofClamp(value, def.min, def.max)), int(def.min), int(def.max));
            intParams.push_back(param);
            gui.add(intParams.back());
        }
    }
}

void ControlManager::saveCurrentParams() {
    auto& snapshot = stateParams[currentState];
    for (auto& p : floatParams) snapshot[p.getName()] = p.get();
    for (auto& p : intParams) snapshot[p.getName()] = float(p.get());
}

void ControlManager::loadParamsForState(ShaderState state) {
    auto* product = shaderManager->getCurrentProduct();
    if (!product) {
        currentParamValues.clear();
        return;
    }

    auto defs = product->getParamDefs();
    auto& snapshot = stateParams[state];

    // 用默认值填充尚未保存过的参数
    for (const auto& def : defs) {
        if (snapshot.find(def.name) == snapshot.end()) {
            snapshot[def.name] = def.defaultValue;
        }
    }

    currentParamValues = snapshot;
}

void ControlManager::draw() {
    shaderManager->draw(ofGetWidth(), ofGetHeight());

    // 如果有待保存的 Preset，在绘制任何 UI 覆盖层之前截取当前渲染画面
    if (!pendingPresetFolder.empty()) {
        finishPendingPresetSave();
    }

    string info = "State: " + shaderManager->getCurrentName()
        + "  |  Texture: " + (usesNoiseTexture() ? "Noise.png" : textureSourceManager->getName())
        + "  |  " + (shaderManager->isPaused() ? "PAUSED" : "PLAYING")
        + "  |  SPACE pause  |  LEFT/RIGHT state  |  C source  |  R reload  |  S save folder  |  L load folder";
    ofDrawBitmapString(info, 20, 30);

    if (cameraPreviewVisible()) {
        string camInfo = textureSourceManager->getInfo();
        ofDrawBitmapString(camInfo, 20, 50);
        textureSourceManager->drawPreview(ofGetWidth() - 180, 20, 160, 120);
    }

    gui.draw();
}

void ControlManager::keyPressed(int key) {
    if (key == OF_KEY_RIGHT) {
        int next = (static_cast<int>(currentState) + 1) % static_cast<int>(ShaderState::COUNT);
        currentState = static_cast<ShaderState>(next);
        applyState();
    } else if (key == OF_KEY_LEFT) {
        int count = static_cast<int>(ShaderState::COUNT);
        int prev = (static_cast<int>(currentState) - 1 + count) % count;
        currentState = static_cast<ShaderState>(prev);
        applyState();
    } else if (key == 'r' || key == 'R') {
        shaderManager->reload();
        applyState();
    } else if (key == 'c' || key == 'C') {
        if (!usesNoiseTexture() && textureSourceManager) {
            textureSourceManager->nextSource();
            applyState();
        }
    } else if (key == ' ') {
        shaderManager->togglePause();
    } else if (key == 's' || key == 'S') {
        savePresetFolder();
    } else if (key == 'l' || key == 'L') {
        loadPresetFolder();
    }
}

void ControlManager::keyReleased(int key) {
}

void ControlManager::mouseMoved(int x, int y) {
}

void ControlManager::mouseDragged(int x, int y, int button) {
    // 仅在 shepardNoise 状态下，用中键/右键进行精细化 UV 偏移
    if (currentState == ShaderState::SHEPARD_NOISE && uvDragging) {
        float dx = (x - uvLastX) * uvSensitivity;
        float dy = (y - uvLastY) * uvSensitivity;

        // 查找 UV Offset 参数并更新
        for (auto& p : floatParams) {
            if (p.getName() == "uvOffsetX") {
                p = ofClamp(p + dx, -10.0f, 10.0f);
            } else if (p.getName() == "uvOffsetY") {
                p = ofClamp(p + dy, -10.0f, 10.0f);
            }
        }

        uvLastX = x;
        uvLastY = y;
    }
}

void ControlManager::mousePressed(int x, int y, int button) {
    // button != 0 表示非左键（中键或右键），避免不同平台映射差异
    if (currentState == ShaderState::SHEPARD_NOISE && button != 0) {
        uvDragging = true;
        uvLastX = x;
        uvLastY = y;
    }
}

void ControlManager::mouseReleased(int x, int y, int button) {
    if (button != 0) {
        uvDragging = false;
    }
}

void ControlManager::mouseScrolled(int x, int y, float scrollX, float scrollY) {
    // 仅在 shepardNoise 状态下用滚轮调节 Tex Scale
    if (currentState == ShaderState::SHEPARD_NOISE) {
        for (auto& p : floatParams) {
            if (p.getName() == "texScale") {
                p = ofClamp(p + scrollY * 10.0f, 1.0f, 2000.0f);
                break;
            }
        }
    }
}

void ControlManager::windowResized(int w, int h) {
}

// ============ Preset 保存/加载（文件夹形式） ============

void ControlManager::savePresetFolder() {
    auto result = ofSystemSaveDialog("preset.json", "Save Preset Folder");
    if (!result.bSuccess) return;

    // 把用户选择的文件路径转成一个文件夹路径：去掉常见扩展名
    string folderPath = result.getPath();
    string ext = ofFilePath::getFileExt(folderPath);
    if (ext == "json" || ext == "png" || ext == "jpg" || ext == "jpeg") {
        folderPath = ofFilePath::removeExt(folderPath);
    }

    if (!ofDirectory::createDirectory(folderPath, false, true)) {
        ofLogWarning("ControlManager") << "failed to create preset folder: " << folderPath;
        return;
    }

    string shaderName = shaderManager->getCurrentName();
    string shadersDir = ofFilePath::join(folderPath, "shadersGL3");

    // 1. 复制当前 shader 的源文件
    string dataShadersDir = ofToDataPath("shadersGL3");
    if (!copyShaderFiles(dataShadersDir, shadersDir, shaderName, true)) {
        ofLogWarning("ControlManager") << "failed to copy shader files for: " << shaderName;
    }

    // 2. 延迟到下一帧 draw 中截取窗口渲染画面作为 preview.png
    pendingPresetFolder = folderPath;
    pendingPresetShaderName = shaderName;

    ofLogNotice("ControlManager") << "preparing preset save: " << folderPath;
}

void ControlManager::finishPendingPresetSave() {
    if (pendingPresetFolder.empty()) return;

    // 截屏：此时 shader 已画完，UI 覆盖层尚未绘制
    ofImage screenshot;
    screenshot.grabScreen(0, 0, ofGetWidth(), ofGetHeight());

    string previewPath = ofFilePath::join(pendingPresetFolder, "preview.png");
    if (!screenshot.save(previewPath)) {
        ofLogWarning("ControlManager") << "failed to save preview screenshot";
    }

    // 保存参数 JSON
    string presetName = ofFilePath::getBaseName(pendingPresetFolder);
    ofJson json = currentStateToJson(presetName);
    json["shaderName"] = pendingPresetShaderName.empty() ? shaderManager->getCurrentName() : pendingPresetShaderName;
    json["previewFile"] = "preview.png";

    string jsonPath = ofFilePath::join(pendingPresetFolder, "preset.json");
    ofSaveJson(jsonPath, json);

    ofLogNotice("ControlManager") << "preset saved: " << pendingPresetFolder;

    pendingPresetFolder.clear();
    pendingPresetShaderName.clear();
}

void ControlManager::loadPresetFolder() {
    auto result = ofSystemLoadDialog("Select Preset Folder", true);
    if (!result.bSuccess) return;

    string folderPath = result.getPath();
    string jsonPath = ofFilePath::join(folderPath, "preset.json");

    ofJson json = ofLoadJson(jsonPath);
    if (json.is_null()) {
        ofLogWarning("ControlManager") << "preset.json not found in " << folderPath;
        return;
    }

    // 1. 恢复 shader 源文件到项目 data/shadersGL3
    string shaderName = json.contains("shaderName")
        ? json["shaderName"].get<string>()
        : shaderStateToString(currentState);
    string presetShadersDir = ofFilePath::join(folderPath, "shadersGL3");
    string dataShadersDir = ofToDataPath("shadersGL3");
    if (!copyShaderFiles(presetShadersDir, dataShadersDir, shaderName, true)) {
        ofLogWarning("ControlManager") << "failed to restore shader files for: " << shaderName;
    }

    // 2. 设置状态并重新加载 shader（会从磁盘读取刚复制回来的源文件）
    if (json.contains("state")) {
        currentState = shaderStateFromString(json["state"]);
    }
    shaderManager->reload();
    applyState();

    // 3. 恢复参数
    applyParamsFromJson(json);

    ofLogNotice("ControlManager") << "preset loaded: " << folderPath;
}

ofJson ControlManager::currentStateToJson(const string& name) const {
    ofJson json;
    json["name"] = name;
    json["state"] = shaderStateToString(currentState);
    json["params"] = currentParamValues;
    return json;
}

void ControlManager::applyParamsFromJson(const ofJson& json) {
    if (!json.contains("params")) return;

    currentParamValues.clear();
    for (auto it = json["params"].begin(); it != json["params"].end(); ++it) {
        currentParamValues[it.key()] = it.value().get<float>();
    }
    stateParams[currentState] = currentParamValues;

    // 更新现有 GUI 参数值
    for (auto& p : floatParams) {
        auto it = currentParamValues.find(p.getName());
        if (it != currentParamValues.end()) {
            p = ofClamp(it->second, p.getMin(), p.getMax());
        }
    }
    for (auto& p : intParams) {
        auto it = currentParamValues.find(p.getName());
        if (it != currentParamValues.end()) {
            p = int(ofClamp(it->second, p.getMin(), p.getMax()));
        }
    }
}

bool ControlManager::copyShaderFiles(const string& srcDir, const string& dstDir,
                                     const string& shaderName, bool overwrite) {
    string srcFrag = ofFilePath::join(srcDir, shaderName + ".frag");
    string srcVert = ofFilePath::join(srcDir, shaderName + ".vert");
    string dstFrag = ofFilePath::join(dstDir, shaderName + ".frag");
    string dstVert = ofFilePath::join(dstDir, shaderName + ".vert");

    if (!ofFile::doesFileExist(srcFrag, false) || !ofFile::doesFileExist(srcVert, false)) {
        return false;
    }

    ofDirectory::createDirectory(dstDir, false, true);

    bool ok = true;
    ok &= ofFile::copyFromTo(srcFrag, dstFrag, false, overwrite);
    ok &= ofFile::copyFromTo(srcVert, dstVert, false, overwrite);
    return ok;
}

string ControlManager::shaderStateToString(ShaderState state) const {
    switch (state) {
        case ShaderState::RIVER:          return "RIVER";
        case ShaderState::RIVER_DUAL_FBM: return "RIVER_DUAL_FBM";
        case ShaderState::TERRAIN:        return "TERRAIN";
        case ShaderState::FLAGSTONE:      return "FLAGSTONE";
        case ShaderState::LOG_TUNNEL:     return "LOG_TUNNEL";
        case ShaderState::SHEPARD_NOISE:  return "SHEPARD_NOISE";
        default:                          return "RIVER";
    }
}

ShaderState ControlManager::shaderStateFromString(const string& str) const {
    if (str == "RIVER_DUAL_FBM") return ShaderState::RIVER_DUAL_FBM;
    if (str == "TERRAIN")        return ShaderState::TERRAIN;
    if (str == "FLAGSTONE")      return ShaderState::FLAGSTONE;
    if (str == "LOG_TUNNEL")     return ShaderState::LOG_TUNNEL;
    if (str == "SHEPARD_NOISE")  return ShaderState::SHEPARD_NOISE;
    return ShaderState::RIVER;
}
