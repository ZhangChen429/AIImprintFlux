#include "CameraController.h"

bool CameraController::setup(int deviceId, int width, int height, int frameRate) {
    camWidth = width;
    camHeight = height;
    camFrameRate = frameRate;

    devices = grabber.listDevices();
    for (auto& d : devices) {
        ofLogNotice("CameraController") << "Device " << d.id << ": " << d.deviceName;
    }

    currentDeviceId = deviceId;
    grabber.setDeviceID(currentDeviceId);
    grabber.setDesiredFrameRate(camFrameRate);

    ready = grabber.setup(camWidth, camHeight);
    if (ready && grabber.getTexture().isAllocated()) {
        grabber.getTexture().setTextureWrap(GL_REPEAT, GL_REPEAT);
    }

    return ready;
}

void CameraController::update() {
    if (grabber.isInitialized()) {
        grabber.update();
    }
}

void CameraController::drawPreview(float x, float y, float w, float h) {
    if (isReady()) {
        grabber.draw(x, y, w, h);
    }
}

bool CameraController::isReady() const {
    return ready && grabber.isInitialized() && grabber.getTexture().isAllocated();
}

ofTexture* CameraController::getTexture() {
    if (!isReady()) {
        return nullptr;
    }
    return &grabber.getTexture();
}

void CameraController::listDevices() {
    devices = grabber.listDevices();
}

bool CameraController::switchDevice(int deviceId) {
    if (deviceId < 0 || deviceId >= (int)devices.size()) {
        ofLogWarning("CameraController") << "Invalid device ID: " << deviceId;
        return false;
    }

    grabber.close();
    ready = false;

    currentDeviceId = deviceId;
    grabber.setDeviceID(currentDeviceId);
    grabber.setDesiredFrameRate(camFrameRate);

    ready = grabber.setup(camWidth, camHeight);
    if (ready && grabber.getTexture().isAllocated()) {
        grabber.getTexture().setTextureWrap(GL_REPEAT, GL_REPEAT);
    }

    ofLogNotice("CameraController") << "Switched to device " << currentDeviceId
        << ": " << getCurrentDeviceName();

    return ready;
}

bool CameraController::nextDevice() {
    if (devices.empty()) return false;
    int nextId = (currentDeviceId + 1) % (int)devices.size();
    return switchDevice(nextId);
}

int CameraController::getCurrentDeviceId() const {
    return currentDeviceId;
}

int CameraController::getDeviceCount() const {
    return (int)devices.size();
}

string CameraController::getCurrentDeviceName() const {
    if (currentDeviceId >= 0 && currentDeviceId < (int)devices.size()) {
        return devices[currentDeviceId].deviceName;
    }
    return "Unknown";
}
