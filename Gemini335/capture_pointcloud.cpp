#include <libobsensor/ObSensor.hpp>
#include <libobsensor/hpp/Utils.hpp>
#include <fstream>
#include <iostream>
#include <cmath>

int main() try {
    ob::Context::setLoggerSeverity(OB_LOG_SEVERITY_WARN);
    ob::Pipeline pipeline;
    auto info = pipeline.getDevice()->getDeviceInfo();
    std::cout << "Device: " << info->getName() << " Firmware: " << info->getFirmwareVersion()
              << " Connection: " << info->getConnectionType() << std::endl;
    auto profiles = pipeline.getStreamProfileList(OB_SENSOR_DEPTH);
    std::shared_ptr<ob::VideoStreamProfile> selected;
    for(uint32_t i=0; i<profiles->getCount(); ++i) {
        auto p = profiles->getProfile(i)->as<ob::VideoStreamProfile>();
        std::cout << "Depth profile " << p->getWidth() << "x" << p->getHeight()
                  << " @ " << p->getFps() << " format " << p->getFormat() << std::endl;
        if(p->getFormat()==OB_FORMAT_Y16 && p->getWidth()==640 && p->getHeight()==480 && p->getFps()<=15) selected=p;
    }
    if(!selected) selected=profiles->getProfile(0)->as<ob::VideoStreamProfile>();
    auto config=std::make_shared<ob::Config>();
    config->enableStream(selected);
    pipeline.start(config);
    ob::PointCloudFilter cloud;
    cloud.setCreatePointFormat(OB_FORMAT_POINT);
    for(int attempt=0, received=0; attempt<40; ++attempt) {
        auto frames=pipeline.waitForFrameset(1000);
        if(!frames || !frames->getDepthFrame()) continue;
        if(++received<10) continue;
        auto depth=frames->getDepthFrame();
        auto points=cloud.process(frames);
        if(!points) continue;
        auto p=reinterpret_cast<const OBPoint*>(points->getData());
        size_t count=points->getDataSize()/sizeof(OBPoint), valid=0;
        for(size_t i=0;i<count;++i) if(std::isfinite(p[i].z) && p[i].z>0) ++valid;
        if(!valid) continue;
        if(!ob::PointCloudHelper::savePointcloudToPly("DepthPoints.ply",points,false,false,50)) throw std::runtime_error("PLY save failed");
        std::ofstream raw("depth_u16.raw",std::ios::binary);
        raw.write(reinterpret_cast<const char*>(depth->getData()),depth->getDataSize());
        std::ofstream meta("capture_info.txt");
        meta << depth->getWidth() << " " << depth->getHeight() << " " << depth->getValueScale() << " " << valid << " " << count << "\n";
        std::cout << "SUCCESS: " << valid << "/" << count << " valid points, depth " << depth->getWidth() << "x" << depth->getHeight() << ", scale " << depth->getValueScale() << " mm/unit" << std::endl;
        pipeline.stop();
        return 0;
    }
    pipeline.stop();
    std::cerr << "No valid point cloud received\n";
    return 2;
} catch(const std::exception &e) {std::cerr << e.what() << std::endl; return 1;}
