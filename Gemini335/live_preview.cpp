#include <libobsensor/ObSensor.hpp>
#include <opencv2/opencv.hpp>
#include <chrono>
#include <iostream>
#include <set>

int main(int argc, char** argv) try {
 const std::string mode=argc>1?argv[1]:"--color";
 const std::set<std::string> modes={"--color","--max-color","--depth","--max-depth","--both","--list","--help"};
 if(argc>2 || !modes.count(mode)){std::cerr<<"Unknown arguments. Use --help\n";return 1;}
 if(mode=="--help"){
  std::cout<<"Usage: live_preview [mode]\n"
   "  --color      Color 640x480, prefer 15 FPS (default)\n"
   "  --max-color  Highest available color resolution and FPS\n"
   "  --depth      Depth only, 640x480, prefer 5 FPS\n"
   "  --max-depth  Highest available depth resolution and FPS\n"
   "  --both       Color + depth 640x480, prefer 5 FPS; requires a reliable USB connection\n"
   "  --list       List device stream profiles, without starting video\n"
   "Close the previous preview before switching. ESC / Q / window close exits.\n"
   "Depth colors represent 0-5 meters; black means invalid depth.\n";return 0;
 }
 ob::Context::setLoggerSeverity(OB_LOG_SEVERITY_ERROR);
 ob::Pipeline pipe;
 bool both=mode=="--both", color=both || mode=="--color" || mode=="--max-color";
 bool depth=both || mode=="--depth" || mode=="--max-depth";
 auto choose=[&](OBSensorType sensor,bool maximum){
  auto list=pipe.getStreamProfileList(sensor);
  std::shared_ptr<ob::VideoStreamProfile> best; double score=1e30;
  for(unsigned i=0;i<list->getCount();++i){
   auto v=list->getProfile(i)->as<ob::VideoStreamProfile>(); auto fmt=v->getFormat();
   if(mode=="--list")std::cout<<(sensor==OB_SENSOR_COLOR?"Color ":"Depth ")<<v->getWidth()<<"x"<<v->getHeight()<<" @ "<<v->getFps()<<" FPS format="<<fmt<<std::endl;
   if(sensor==OB_SENSOR_COLOR && fmt!=OB_FORMAT_MJPG && fmt!=OB_FORMAT_RGB && fmt!=OB_FORMAT_YUYV)continue;
   if(sensor==OB_SENSOR_DEPTH && fmt!=OB_FORMAT_Y16)continue;
   double s=1000*(abs(int(v->getWidth())-640)+abs(int(v->getHeight())-480))+10*abs(int(v->getFps())-((both || sensor==OB_SENSOR_DEPTH)?5:15));
   if(maximum)s=-double(v->getWidth())*v->getHeight()*1000-v->getFps()*10;
   if(sensor==OB_SENSOR_COLOR && fmt!=OB_FORMAT_MJPG)s+=1;
   if(s<score){score=s;best=v;}
  }
  if(!best)throw std::runtime_error("No supported stream profile");return best;
 };
 if(mode=="--list"){choose(OB_SENSOR_COLOR,false);choose(OB_SENSOR_DEPTH,false);return 0;}
 auto cfg=std::make_shared<ob::Config>();
 cv::Size rgbSize(640,480),depthSize(640,480);
 auto enable=[&](OBSensorType sensor,bool maximum){auto v=choose(sensor,maximum);cfg->enableStream(v);
  std::cout<<(sensor==OB_SENSOR_COLOR?"Color: ":"Depth: ")<<v->getWidth()<<"x"<<v->getHeight()<<" @ "<<v->getFps()<<" FPS"<<std::endl;
  return cv::Size(v->getWidth(),v->getHeight());};
 if(color)rgbSize=enable(OB_SENSOR_COLOR,mode=="--max-color");
 if(depth)depthSize=enable(OB_SENSOR_DEPTH,mode=="--max-depth");
 pipe.start(cfg);
 const std::string name="Gemini 335Lg "+mode+" | ESC to close";
 cv::namedWindow(name,cv::WINDOW_NORMAL);
 auto size=color?rgbSize:depthSize;cv::resizeWindow(name,both?1280:size.width,size.height);
 cv::Mat rgb=cv::Mat::zeros(rgbSize,CV_8UC3),dep=cv::Mat::zeros(depthSize,CV_8UC3);
 unsigned nc=0,nd=0,lastLogged=0;
 auto lastColor=std::chrono::steady_clock::now(),lastDepth=lastColor;
 for(;;){
  auto fs=pipe.waitForFrameset(100);
  if(fs){
   auto c=fs->getColorFrame();if(color && c){cv::Mat raw;
    if(c->getFormat()==OB_FORMAT_MJPG)raw=cv::imdecode(cv::Mat(1,c->getDataSize(),CV_8U,c->getData()),cv::IMREAD_COLOR);
    else if(c->getFormat()==OB_FORMAT_YUYV)cv::cvtColor(cv::Mat(c->getHeight(),c->getWidth(),CV_8UC2,c->getData()),raw,cv::COLOR_YUV2BGR_YUY2);
    else cv::cvtColor(cv::Mat(c->getHeight(),c->getWidth(),CV_8UC3,c->getData()),raw,cv::COLOR_RGB2BGR);
    if(!raw.empty()){rgb=raw;++nc;lastColor=std::chrono::steady_clock::now();}
   }
   auto d=fs->getDepthFrame();if(depth && d){cv::Mat raw(d->getHeight(),d->getWidth(),CV_16U,d->getData()),gray;
    raw.convertTo(gray,CV_8U,255.0*d->getValueScale()/5000);cv::applyColorMap(gray,dep,cv::COLORMAP_TURBO);dep.setTo(cv::Scalar(0,0,0),raw==0);++nd;lastDepth=std::chrono::steady_clock::now();
   }
  }
  auto now=std::chrono::steady_clock::now();
  if((color && now-lastColor>std::chrono::seconds(10)) || (depth && now-lastDepth>std::chrono::seconds(10)))throw std::runtime_error("No frames for 10 seconds. Check USB connection; try a single stream.");
  cv::Mat canvas;if(both){cv::Mat a,b;cv::resize(rgb,a,{640,480});cv::resize(dep,b,{640,480});cv::hconcat(a,b,canvas);}else canvas=(color?rgb:dep).clone();
  const std::string status=both?"RGB "+std::to_string(nc)+" / Depth "+std::to_string(nd):(color?"RGB "+std::to_string(nc):"Depth "+std::to_string(nd)+" | 0-5m");
  cv::putText(canvas,status,{15,30},cv::FONT_HERSHEY_SIMPLEX,.7,{255,255,255},2);cv::imshow(name,canvas);
  unsigned count=nc+nd;if(count>=lastLogged+30){std::cout<<"LIVE RGB="<<nc<<" depth="<<nd<<std::endl;lastLogged=count;}
  int key=cv::waitKey(1);if(key==27 || key=='q' || cv::getWindowProperty(name,cv::WND_PROP_VISIBLE)<1)break;
 }
 pipe.stop();return 0;
} catch(const std::exception&e){std::cerr<<e.what()<<std::endl;return 1;}
