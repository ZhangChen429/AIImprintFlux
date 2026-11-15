#pragma once

#include "ITextureSource.h"
#include "CameraController.h"

// Concrete Product: 相机实时纹理
class CameraTextureSource : public ITextureSource {
public:
    void setup() override;
    void update() override;

    bool isReady() const override;
    ofTexture* getTexture() override;
    string getName() const override { return "Camera"; }
    string getInfo() const override;

    void drawPreview(float x, float y, float w, float h) override;

    bool nextDevice();
    int getDeviceCount() const;

private:
    CameraController cameraController;
};
