# Gemini 335Lg 原生 SDK 示例

使用 Orbbec SDK v2 的独立 C++ 相机实验，不依赖 ROS。ROS 2、RK3588 与 PC 的部署见 [EdgeComputingCar](../EdgeComputingCar/deploy/README.md)。

| 文件 | 用途 |
|---|---|
| `capture_pointcloud.cpp` | 采集一帧有效深度点云，同时保存原始深度和尺寸、比例参数 |
| `inspect_streams.cpp` | 读取设备参数，依次采集左右红外和彩色图像 |
| `live_preview.cpp` | OpenCV 实时显示彩色、深度，或并排显示两路 |
| `render_pointcloud.py` | 将采集的深度和点云渲染成 PNG |
| `build.sh` | 编译三个 C++ 示例到 `build/` |

## 安装（Ubuntu PC）

本机验证环境为 Ubuntu 24.04 x86-64、Orbbec SDK 2.10.6。下列系统安装命令需管理员权限。

```bash
sudo apt update
sudo apt install build-essential pkg-config libopencv-dev python3-numpy python3-matplotlib
```

从 [Orbbec 官方 v2.10.6 发布页](https://github.com/orbbec/OrbbecSDK_v2/releases/tag/v2.10.6)下载与系统架构匹配的 Debian 安装包。在下载目录执行：

```bash
sudo apt install ./OrbbecSDK_v2.10.6_amd64.deb
sudo bash /opt/OrbbecSDK_v2.10.6/shared/install_udev_rules.sh
```

安装 USB 规则后重新插拔相机。此版本 Debian 包安装在 `/opt/OrbbecSDK_v2.10.6`；无需在项目里再解压一份。SDK 并非只能安装到 `/opt`，自定义安装位置可通过 `ORBBEC_SDK_ROOT` 指定。ARM64 机器必须使用匹配架构的 SDK 和依赖，本示例尚未在 RK3588 上验证；不要使用 amd64 包。

检查安装：

```bash
dpkg-query -W orbbecsdk
ls /opt/OrbbecSDK_v2.10.6/include/libobsensor/ObSensor.hpp
ls /opt/OrbbecSDK_v2.10.6/lib/libOrbbecSDK.so
lsusb -t
```

优先直连 USB 3.0 数据口。USB 2.0 或 Hub 带宽不足时先测试单路深度；关闭其他占用相机的 Viewer、ROS 驱动或示例进程。

## 编译

进入本 README 所在的 `Gemini335` 目录：

```bash
./build.sh
# 自定义 SDK 路径时：
# ORBBEC_SDK_ROOT=/opt/your-sdk ./build.sh
ldd build/live_preview
./build/live_preview --help
```

构建脚本写入所选 SDK 的库搜索路径，运行时无需依赖项目内的 `sdk/`。移动 SDK 后应重新编译。不要使用目录根部历史遗留的可执行文件，它们可能仍引用旧路径。

## 运行

程序将采集文件写入当前工作目录。建议统一进入被 Git 忽略的 `output/`，避免污染源码目录：

```bash
mkdir -p output
cd output
../build/live_preview --list
../build/live_preview --depth
# 关闭前一个预览后再运行其他模式：
../build/live_preview --color
../build/live_preview --both
```

`--depth` 优先选择 640×480、5 FPS；`--color` 优先 640×480、15 FPS。实际格式取决于设备可用配置。`--both` 是两路并排预览，不提供 RGB-D 配准或 SLAM。按 Esc/Q 或关闭窗口退出；预览需要图形桌面。

在 `output/` 中采集并渲染：

```bash
../build/capture_pointcloud
python3 ../render_pointcloud.py
../build/inspect_streams
```

输出包括 `DepthPoints.ply`、`depth_u16.raw`、`capture_info.txt`、`pointcloud_preview.png`，以及 `color.ppm`、`ir_left.pgm`、`ir_right.pgm`。再次运行会覆盖同名文件；需要留存时使用不同的采集目录。渲染脚本应在采集成功后执行，需要三个采集文件完整且来自同一次运行。

## Git 与验证范围

只提交示例源码、构建脚本和说明。SDK、安装包、可执行文件、日志、点云、原始深度和历史采集目录均忽略；已有采集结果留在本地。`esp32-cat-display/` 是另一个带独立 Git 历史的本地项目，不属于相机示例，保持原样并忽略。

整理时验证三个程序可使用 `/opt` SDK 编译，预览帮助可运行，动态链接无缺失，已有采集数据可生成预览；这不代表本次完成了相机实机采集或 ARM64 验证。
