#include "CameraTextureSource.h"

void CameraTextureSource::setup() {
    cameraController.setup(0, 640, 480, 30);
}

void CameraTextureSource::update() {
    cameraController.update();
}

bool CameraTextureSource::isReady() const {
    return cameraController.isReady();
}

ofTexture* CameraTextureSource::getTexture() {
    return cameraController.getTexture();
}

string CameraTextureSource::getInfo() const {
    return "Cam " + ofToString(cameraController.getCurrentDeviceId())
        + "/" + ofToString(cameraController.getDeviceCount())
        + ": " + cameraController.getCurrentDeviceName();
}

void CameraTextureSource::drawPreview(float x, float y, float w, float h) {
    cameraController.drawPreview(x, y, w, h);
}

bool CameraTextureSource::nextDevice() {
    if (cameraController.getDeviceCount() > 1) {
        return cameraController.nextDevice();
    }
    return false;
}

int CameraTextureSource::getDeviceCount() const {
    return cameraController.getDeviceCount();
}
