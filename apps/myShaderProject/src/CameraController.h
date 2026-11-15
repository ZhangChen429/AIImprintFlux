#pragma once

#include "ofMain.h"

class CameraController {
public:
    bool setup(int deviceId = 0, int width = 640, int height = 480, int frameRate = 30);
    void update();
    void drawPreview(float x, float y, float w, float h);

    bool isReady() const;
    ofTexture* getTexture();

    void listDevices();
    bool switchDevice(int deviceId);
    bool nextDevice();
    int getCurrentDeviceId() const;
    int getDeviceCount() const;
    string getCurrentDeviceName() const;

private:
    ofVideoGrabber grabber;
    bool ready = false;
    int currentDeviceId = 0;
    int camWidth = 640;
    int camHeight = 480;
    int camFrameRate = 30;
    vector<ofVideoDevice> devices;
};
