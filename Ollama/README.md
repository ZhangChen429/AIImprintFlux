# Ollama

目标：在你自己的云 GPU 服务器运行模型，本机通过 SSH 隧道调用 API，并接入 Pi。
当前状态：已准备模板；尚未连接服务器、部署容器或下载模型，尚未验证 GPU 推理。

## 服务器要求

模板面向 Linux + NVIDIA GPU + Docker Compose V2，需要已安装 NVIDIA 驱动和 NVIDIA Container Toolkit。AMD GPU、无 systemd 的租赁容器、禁止 Docker 的平台需按实际环境调整。

在服务器检查：

```bash
nvidia-smi
docker version
docker compose version
```

缺少依赖时参考 [Ollama Docker 文档](https://docs.ollama.com/docker) 和 [NVIDIA Toolkit 文档](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html)。配置 Toolkit 可能需要重启 Docker，先确认现有任务。

## 部署到服务器

上传本目录至服务器持久化磁盘，进入该目录执行：

```bash
cp .env.example .env
# 编辑 .env，把 OLLAMA_VERSION 改成已核实存在的正式镜像版本号。
# 镜像版本：https://hub.docker.com/r/ollama/ollama/tags
docker compose config --quiet
docker compose pull
docker compose up -d
docker compose ps
docker compose logs --tail 100 ollama
docker compose exec ollama ollama --version
```

模型需按显存、磁盘和任务选择，暂未指定默认模型。将下方 MODEL_NAME 替换为 [模型库](https://ollama.com/library) 中真实存在的模型标签：

```bash
docker compose exec ollama ollama pull MODEL_NAME
docker compose exec ollama ollama run MODEL_NAME
docker compose exec ollama ollama ps
```

`ollama ps` 用于检查实际 GPU 使用情况。模板设置单模型、单并发、4096 上下文，后续按显存调整；关闭官方云功能，推理在自己的服务器执行。

容器宿主机端口只绑定 `127.0.0.1`，无需将 11434 加入公网安全组。权重保存于 Docker 命名卷 `ollama-data`（实际名称带项目前缀），需确认 Docker 数据目录位于云平台持久化磁盘。`docker compose down` 停止服务并保留权重；附加 `-v` 会删除卷。销毁云服务器可能丢失磁盘。

## Windows 本机连接

本机只需要 OpenSSH，无需安装 Ollama。在仓库根目录运行：

```powershell
.\Ollama\connect.ps1 -Destination 用户名@服务器地址
# SSH 非默认端口追加 -SshPort 2222；Destination 也支持 SSH 配置别名。
```

首次连接核对 SSH 指纹，保持终端开启。在另一个终端检查：

```powershell
.\Ollama\check.ps1
.\Ollama\check.ps1 -Model '实际模型名称' -Prompt '你好，请介绍你自己'
```

隧道本机端口默认 `11435`，避免占用本机 Ollama 默认端口。可用 `-LocalPort` 修改，两份脚本需一致；服务器端口默认 `11434`，隧道可用 `-RemotePort` 修改。

## 接入 Pi

将 `../PiAgent/config/models.ollama.example.json` 合并至 `../PiAgent/.pi-agent/models.json`，保留已有服务商；将 `baseUrl` 改为 `http://127.0.0.1:11435/v1`，模型 ID 改为服务器实际名称。`apiKey: ollama` 只是兼容客户端用的占位值，不是服务端鉴权。作为 Pi Agent 使用还需模型支持工具调用。

## AI / VLA 学习

Ollama 提供大语言模型及其支持的视觉语言模型的推理入口。若 VLA 指 Vision-Language-Action（视觉语言动作模型），其动作输出、机器人数据、训练与控制需要对应项目环境，不能仅靠安装 Ollama 完成；相关实验可放在 `AIProject/`。

服务器确定后，先检查系统、GPU 显存、持久化磁盘与网络，再选模型并验证完整推理。

官方参考：[Docker](https://docs.ollama.com/docker) · [GPU](https://docs.ollama.com/gpu) · [Compose GPU](https://docs.docker.com/compose/how-tos/gpu-support/) · [FAQ](https://docs.ollama.com/faq)
