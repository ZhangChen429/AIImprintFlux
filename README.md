# AIImprintFlux

机器学习、模型训练、算法与 AI 工具的个人学习仓库。

```text
AI/
├── PiAgent/              Pi 的启动、配置模板和更新脚本
│   └── upstream/         Pi 官方源码 Git 子模块，跟踪 stable 分支
├── Ollama/               模型部署相关配置与记录
├── AIProject/            AI 实验与项目
├── RustBackend/          Rust 后端入门项目，独立私有仓库子模块
├── GoDeviceBackend/      Go 设备管理后端学习项目，独立私有仓库子模块
├── EdgeComputingCar/     边缘计算小车，独立私有仓库子模块
│   ├── ESP32MotionControl/ ESP32 运动控制项目分类
│   │   └── esp32-gamepad-car/ 手柄麦克纳姆小车
│   └── DepthCameraSLAM/   深度相机 SLAM
│       └── orbslam3-rgbd/ ORB-SLAM3 RGB-D 实验
└── Node笔记/             Node.js 学习笔记
```

Rust 后端学习从 [RustBackend/README.md](RustBackend/README.md) 开始：包含启动说明、待办事项 API 和中文练习路线。该子模块为私有仓库，克隆时需要有访问权限的 GitHub 账号。

Go 设备管理后端从 [GoDeviceBackend/README.md](GoDeviceBackend/README.md) 开始：包含设备注册、心跳、在线状态和后续 ESP32 局域网接入说明。该子模块也是私有仓库。

边缘计算小车从 [EdgeComputingCar/README.md](EdgeComputingCar/README.md) 开始，包含 ESP32 运动控制和深度相机 SLAM 两个模块；ESP32 模块下按小车、机械臂等设备项目分级组织，面向 RK3588 小车集成。该子模块为私有仓库。

## 获取仓库

```powershell
git clone --recurse-submodules https://github.com/ZhangChen429/AIImprintFlux.git
cd AIImprintFlux
.\PiAgent\setup.cmd
.\PiAgent\pi.cmd
```

需要 Git、Node.js 22.19 或更新版本以及 npm。Windows 下 Pi 的 Bash 工具使用 Git for Windows。
首次启动后用 `/login` 连接模型服务商，再用 `/model` 选择模型。

## 更新 Pi

先退出正在运行的 Pi 会话（Windows 会锁住运行中的原生库），再在仓库根目录执行：

```powershell
.\PiAgent\update.cmd
git diff --submodule=short
git add PiAgent/upstream PiAgent/package.json PiAgent/package-lock.json
git commit -m "chore: update Pi stable release"
git push
```

`update.cmd` 更新官方 stable 子模块，并安装源码版本对应的官方 npm 运行包。源码用于查看、学习和锁定版本；实际启动使用发布包，无需在本机编译完整 monorepo。
父仓库记录子模块的具体提交，因此其他机器能恢复相同源码版本。更新脚本不会自动提交或推送。

已有克隆同步本仓库时：

```powershell
git pull --recurse-submodules
git submodule update --init --recursive
.\PiAgent\setup.cmd
```

Pi 登录凭据、会话、安装依赖、模型权重和缓存均留在本地，不提交到 GitHub。
配置与启动详见 [PiAgent/README.md](PiAgent/README.md)。

## ESP32 固件与边缘计算项目

`ROS_ESP`（[RosItem](https://github.com/ZhangChen429/RosItem)）和 `EdgeComputingCar` 是两个并列的子模块。ESP32 固件位于 `ROS_ESP/esp32-gamepad-car/`，不嵌套在 EdgeComputingCar 中。

```bash
git submodule update --init ROS_ESP EdgeComputingCar
```

两者独立提交、推送，再分别更新本仓库中的子模块指针。此工作区的 ROS_ESP 不会自动同步其他本机工作区的未提交修改。
