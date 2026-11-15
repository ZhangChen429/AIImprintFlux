#include "ofApp.h"

void ofApp::setup(){
    // Disable ARB textures so image textures use GL_TEXTURE_2D.
    ofDisableArbTex();

    shaderManager.setup();
    textureSourceManager.setup("tile.jpg");

    if (noiseImage.load("Noise.png")) {
        noiseImage.getTexture().setTextureWrap(GL_REPEAT, GL_REPEAT);
        ofLogNotice("ofApp") << "Loaded Noise.png successfully";
    } else {
        ofLogWarning("ofApp") << "Failed to load Noise.png";
    }

    controlManager.setup(&shaderManager, &textureSourceManager, &noiseImage);
}

void ofApp::update(){
    textureSourceManager.update();
    controlManager.update();
}

void ofApp::draw(){
    controlManager.draw();
}

void ofApp::keyPressed(int key){
    controlManager.keyPressed(key);
}

void ofApp::keyReleased(int key){
    controlManager.keyReleased(key);
}

void ofApp::mouseMoved(int x, int y ){
    controlManager.mouseMoved(x, y);
}

void ofApp::mouseDragged(int x, int y, int button){
    controlManager.mouseDragged(x, y, button);
}

void ofApp::mousePressed(int x, int y, int button){
    controlManager.mousePressed(x, y, button);
}

void ofApp::mouseReleased(int x, int y, int button){
    controlManager.mouseReleased(x, y, button);
}

void ofApp::mouseScrolled(int x, int y, float scrollX, float scrollY){
    controlManager.mouseScrolled(x, y, scrollX, scrollY);
}

void ofApp::mouseEntered(int x, int y){
}

void ofApp::mouseExited(int x, int y){
}

void ofApp::windowResized(int w, int h){
    controlManager.windowResized(w, h);
}

void ofApp::gotMessage(ofMessage msg){
}

void ofApp::dragEvent(ofDragInfo dragInfo){
}
