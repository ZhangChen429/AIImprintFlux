# ECS 双人科普 Demo

在 PiAgent 目录运行。需要 Node.js 24、Chrome 或 Edge，以及本项目的 npm 依赖。本机为 Windows x64，其他平台可用 REMOTION_BINARIES_DIR 指定含 ffmpeg 和 ffprobe 的目录。可以用 REMOTION_BROWSER_EXECUTABLE 指定浏览器。

| Pi 命令 | PowerShell | 用途 |
|---|---|---|
| /ecs-video | npm.cmd run video:ecs | 复用现有配音，重新导出 1080p MP4 |
| /ecs-video preview | npm.cmd run video:ecs -- --preview | 只导出七张章节预览 |
| /ecs-video synthesize | npm.cmd run video:ecs -- --synthesize | 用 Replicate 补齐缺失的配音，再导出视频。新生成的配音会计费 |

首次运行若没有缓存，请先按项目 README 配置 .pi-agent/.env.replicate，再选择 synthesize。正常重渲染、预览和 AI 工具 render_ecs_video 都不会请求付费配音。输出在 output/video/ecs 下。ecs.mp4 已含中文字幕，ecs.srt 用于后期编辑，timeline.json 的时间单位为帧，assets 存放逐句音频。请保留 assets 目录，避免重复计费。渲染不会自动播放。

## 修改内容

- ecs.json 按主持人、章节编号、台词组织。直接替换台词时保留 16 句的顺序。调整句数、案例或数值时需要同步修改 Ecs.jsx 里的图示与分镜索引。
- audio.mjs 调用已有 MiniMax 模块，单独指定新闻女声和播报男声，使用中性语气与 WAV 格式。不会覆盖日常语音偏好。音频按请求参数缓存。
- Ecs.jsx 用 React 和 SVG 绘制场景。每段起点按上一段实测时长计算，句间预留 7 帧。画面上的计时器显示模拟中的时间。
- mix.mjs 按时间轴对齐人声并调整响度，使用本地 FFmpeg 将声音合入 Remotion 的 H.264 视频。
- 导出后运行 node scripts/Tset/test-ecs-video.mjs，检查音视频时长、编码、字幕及每一段的音量。

## 豆包语音播客

1. 在[豆包语音控制台](https://console.volcengine.com/speech/new/setting/activate?projectName=default)开通语音播客，在 [API Key 管理](https://console.volcengine.com/speech/new/setting/apikeys?projectName=default)获取语音密钥。
2. 在 PiAgent 目录下创建或编辑已被 Git 忽略的 .pi-agent/.env.doubao，填入一行 `DOUBAO_SPEECH_API_KEY=你的语音密钥`。同名环境变量优先。不读取 .env.ark。
3. 在 Pi 里执行 `/reload`，再执行 `/ecs-video doubao synthesize` 并确认计费。也可以在 PowerShell 运行 `npm.cmd run video:ecs -- --doubao --synthesize`，命令行方式会直接授权合成。
4. 输出为 `output/video/ecs-doubao/ecs.mp4`。之后使用 `/ecs-video doubao` 重渲染或 `/ecs-video doubao preview` 导出预览，只读取缓存。

[播客 API](https://docs.volcengine.com/docs/doubao-voice/podcast?lang=zh) 使用 action=3 一次发送全部对话，固定咪仔和大一先生的发言顺序。每轮按实际音频长度对齐画面，不额外插入 MiniMax 的句间停顿。脚本或音色改变、缓存缺失时会重新合成整段。网络中断不自动重试，避免重复扣费。可运行 `node scripts/Tset/test-doubao.mjs` 离线验证协议，生成后运行 `node scripts/Tset/test-ecs-video.mjs --doubao` 检查成片。
