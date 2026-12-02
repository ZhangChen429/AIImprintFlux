#include <libobsensor/ObSensor.hpp>
#include <fstream>
#include <iostream>
int main() try {
 ob::Context::setLoggerSeverity(OB_LOG_SEVERITY_ERROR);
 ob::Pipeline pipe; auto dev=pipe.getDevice();
 std::cout << "Preset: " << dev->getCurrentPresetName() << std::endl;
 for(auto id:{OB_PROP_LASER_BOOL, OB_PROP_DEPTH_AUTO_EXPOSURE_BOOL, OB_PROP_IR_AUTO_EXPOSURE_BOOL}) try {std::cout<<"Bool property "<<id<<" = "<<dev->getBoolProperty(id)<<std::endl;}catch(std::exception &e){std::cout<<e.what()<<std::endl;}
 for(auto id:{OB_PROP_DEPTH_EXPOSURE_INT,OB_PROP_IR_EXPOSURE_INT,OB_PROP_IR_GAIN_INT}) try {std::cout<<"Int property "<<id<<" = "<<dev->getIntProperty(id)<<std::endl;}catch(std::exception &e){std::cout<<e.what()<<std::endl;}
 for(auto type:{OB_SENSOR_IR_LEFT,OB_SENSOR_IR_RIGHT,OB_SENSOR_COLOR}) {
  auto conf=std::make_shared<ob::Config>();
  conf->enableVideoStream(type,OB_WIDTH_ANY,OB_HEIGHT_ANY,OB_FPS_ANY,type==OB_SENSOR_COLOR?OB_FORMAT_RGB:OB_FORMAT_Y8);
  pipe.start(conf);
  for(int i=0,n=0;i<40;++i) {
   auto fs=pipe.waitForFrameset(1000); if(!fs)continue;
   auto f=fs->getFrame(type==OB_SENSOR_COLOR?OB_FRAME_COLOR:type==OB_SENSOR_IR_LEFT?OB_FRAME_IR_LEFT:OB_FRAME_IR_RIGHT);
   if(!f || ++n<15) continue;
   auto v=f->as<ob::VideoFrame>();
   std::string name=type==OB_SENSOR_COLOR?"color.ppm":type==OB_SENSOR_IR_LEFT?"ir_left.pgm":"ir_right.pgm";
   std::ofstream out(name,std::ios::binary);out<<(type==OB_SENSOR_COLOR?"P6\n":"P5\n")<<v->getWidth()<<" "<<v->getHeight()<<"\n255\n";out.write(reinterpret_cast<char*>(v->getData()),v->getDataSize());
   std::cout<<name<<" "<<v->getWidth()<<"x"<<v->getHeight()<<std::endl;break;
  }
  pipe.stop();
 }
} catch(std::exception &e){std::cerr<<e.what()<<std::endl;return 1;}
