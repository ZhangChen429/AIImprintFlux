# Pi Agent

## 在聊天中发送图片

Windows 下用 Win+Shift+S 截图，回到 Pi 按 F6，看到 `[图片:…]` 后输入问题并回车。可连续粘贴多张。也可以输入 `/paste` 并回车插入截图，再回车发送。截图保存在系统临时目录。Alt+V 仍可用，Ctrl+V 可能被 Windows Terminal 拦截。
本地文件用 `@"D:\图片\示例 1.png" 帮我分析这张图`，支持 PNG、JPEG、WebP 和 GIF，单张最大 32 MB。普通文件路径不会自动上传。

## 图片生成

输入 `/image` 并回车，选择生图服务。选豆包后，继续选择 `/flash`、`/pro` 或 `/5.5`。Pi 会在输入框填好命令，追加描述并回车，确认费用后生成。Esc 取消。直接写 `/image 描述` 也会先询问服务商。

| 快捷命令 | 模型 | 计费与凭证 |
| --- | --- | --- |
| `/image /flash` | Seedream 5.0 Flash | 火山方舟 ARK_API_KEY |
| `/image /pro` | Seedream 5.0 Pro | 火山方舟 ARK_API_KEY |
| `/image /5.5` | Seedream 5.5 | 火山方舟 ARK_API_KEY |
| `/image /mama` | Galverse Mama V2 | Replicate REPLICATE_API_TOKEN |
| `/image /nano` | Google Nano Banana 2.1 | Replicate REPLICATE_API_TOKEN |
| `/image /openai` | GPT Image 2 | OpenAI OPENAI_API_KEY |

服务之间不会自动切换。聊天模型仍通过 `/model` 选择。OpenAI 密钥放在 `.pi-agent/.env.openai`。豆包权限取决于[方舟套餐](https://docs.volcengine.com/docs/ark/agent-plan-personal-visual-models?lang=zh)。

生成后在 Pi 全屏模式双击保存路径打开所在文件夹。豆包和 OpenAI 保存至 `output/images/`，Nano 保存至 `output/Nano/`。

### Galverse Mama V2 动漫生图

    /image /mama 9:16 adult swordswoman, silver hair, black armor, retro anime, cyan background
    /image /mama 2:3 @"D:\素材\角色.png" retro anime, ink outlines, cel shading

默认 1024×1024，支持 1:1、9:16、16:9、2:3 和 3:2。可用 F6 添加一张图生图输入。每次确认后通过 Replicate 生成一张，保留模型默认颗粒和水印设置，保存至 `output/Mama/`。自然语言请说“用 Mama 生图”，工具名 mama_image。

### Nano 参考图

    /image /nano 9:16 2K 黑白漫画墨线，青色几何背景，未来女剑士
    /image /nano 9:16 @"D:\素材\角色.png" @"D:\素材\风格.png" 保留图一角色，采用图二的排线与配色

选好 Nano 后可按 F6 插入截图，确认后才上传。最多 14 张 PNG、JPEG、WebP，每张最多 32 MB。默认 2K，支持 1K、2K、4K。纯文字默认 9:16，有参考图默认跟随原图。关闭联网搜索，输出 PNG。自然语言请明确说“用 Nano 生图”，工具名 nano_image。需要交互确认，取消不会提交。若中途断开，请先查看 https://replicate.com/predictions 避免重复扣费。

离线检查用 node scripts/Tset/test-nano.mjs。


## 新用户入门：配置 API 密钥

按需配置即可。用豆包等方舟模型时配置火山方舟，用 DeepSeek 官方模型时配置 DeepSeek，使用 MiniMax 语音合成时配置 Replicate。三项服务独立计费，密钥不能混用。

### 1. 到哪里申请密钥

| 服务 | 官方入口与操作 | 本地文件 |
|---|---|---|
| 火山方舟 Agent Plan | 登录 [Agent Plan 控制台](https://ark.volcengine.com/region:cn-beijing/subscription/agent-plan)，确认已订阅套餐，复制 **Agent Plan 专属 API Key**。普通方舟 API Key 不适用，详见[官方接入说明](https://docs.volcengine.com/docs/ark/agent-plan-personal-other-tools?lang=zh)。 | `.env.ark` |
| DeepSeek 官方直连 | 登录 [DeepSeek API Keys](https://platform.deepseek.com/api_keys)，创建并复制 API Key。可参考[首次调用指南](https://api-docs.deepseek.com/zh-cn/)。 | `.env.deepseek` |
| Replicate 上的 MiniMax 语音 | 登录 [Replicate API Tokens](https://replicate.com/account/api-tokens)，创建并复制一个 Token。这里用的是 Replicate 令牌，详见[令牌管理说明](https://replicate.com/docs/topics/security/api-tokens)。 | `.env.replicate` |

### 2. 创建纯文本文件

首次安装请先在 `PiAgent` 目录运行 `.\setup.cmd`。打开与 `pi.cmd` 同级的 `.pi-agent` 文件夹，在里面新建需要的文件。已有文件直接编辑，保留其他内容。

```text
PiAgent/
├── pi.cmd
└── .pi-agent/
    ├── .env.ark
    ├── .env.deepseek
    └── .env.replicate
```

每个文件只需写入对应的一行。将等号右侧的示例文字替换为自己的完整密钥，保留左侧变量名。使用 UTF-8 保存。Windows 记事本另存时选择“所有文件”，确认文件名以点开头，末尾没有多余的 `.txt`。

**`.pi-agent/.env.ark`**

```dotenv
ARK_API_KEY=替换为方舟AgentPlan专属密钥
```

**`.pi-agent/.env.deepseek`**

```dotenv
DEEPSEEK_API_KEY=替换为DeepSeek官方密钥
```

**`.pi-agent/.env.replicate`**

```dotenv
REPLICATE_API_TOKEN=替换为Replicate令牌
```

这三个文件已被 Git 忽略。请勿把真实密钥写入源码、`models.json`、README 或聊天消息。如果密钥泄露，请到对应平台撤销并重新创建。

### 3. 启动并检查

在 `PiAgent` 目录运行以下 PowerShell 命令。第一行只显示文件名，方便检查是否误加了 `.txt`。

```powershell
Get-ChildItem -Force .\.pi-agent -Filter '.env.*' -Name
.\pi.cmd
```

| 服务 | 在 Pi 中验证 |
|---|---|
| 火山方舟 | 输入 `/model`，搜索并选择 `ark-code-latest [agent-plan]`，发送一句简短消息。 |
| DeepSeek | 输入 `/model`，搜索并选择 `deepseek-flash [deepseek]`，发送一句简短消息。 |
| Replicate | 输入 `/tts [御姐音] 你好`。看到音频保存路径后点击“播放”。`/voices` 只查本地音色库，无法验证令牌。 |

实际发送消息或生成语音可能消耗额度。仅看到模型名称，无法确认密钥有效。修改文件后请退出 Pi，再通过 `.\pi.cmd` 启动。如果仍使用旧密钥，请检查同名环境变量，它们优先于文件中的值。认证失败时先核对文件名、变量名和密钥所属平台，再检查账户额度或套餐状态。

## 项目结构

`upstream/` 是 Pi 官方源码的 Git 子模块，跟踪 `stable` 分支，由主仓库固定具体提交。
实际启动使用与子模块版本一致的官方 npm 发布包，安装在本目录的 `node_modules` 中；启动器会核对两者版本。
这样可以阅读和更新源码，同时省去完整 monorepo 的本机编译。
Pi 1.4.0 原始依赖固定了存在已知漏洞的 undici 8.10.2，本工作区通过 npm overrides 使用修复版本 8.12.2。

## 启动

从仓库根目录打开 PowerShell，运行以下命令。如果已经在 PiAgent 目录中，直接执行第二行即可。

```powershell
Set-Location .\PiAgent
.\pi.cmd
```

也可以运行 `npm.cmd run pi`。这些入口把工作目录固定到本目录，将 Pi 的配置、登录凭据和会话保存在 `.pi-agent` 中。

上面三项服务无需再通过 `/login` 填写密钥。其他需要登录的服务商可以通过 `/login` 连接，再用 `/model` 选择模型。安装 Pi 本身不会提供模型或 API 额度。

检查安装：

```powershell
.\pi.cmd --version
.\pi.cmd --help
```

## 连接 Ollama

Ollama 负责运行模型，Pi 负责与模型交互、读取文件和执行工具。Ollama 主要用于推理；训练算法仍需要 Python / PyTorch 等工具。

`config/models.ollama.example.json` 是未启用的连接模板。Ollama 准备好后：

1. 用 `ollama list` 获取实际模型名称；作为 Agent 使用的模型需要支持工具调用。
2. 复制模板到 `.pi-agent/models.json`，将占位模型名改为实际名称。已有 models.json 时合并配置，不要覆盖已有服务商。
3. 启动 Pi，输入 `/model` 选择 Ollama 模型。

本机 Ollama 默认使用 `http://127.0.0.1:11434/v1`。若 Ollama 部署在自己的云服务器，可以通过 SSH 隧道连接：

```powershell
ssh -N -L 11434:127.0.0.1:11434 用户名@服务器地址
```

保持隧道终端开启，Pi 仍使用模板中的本机地址。这样无需将 Ollama 的默认无认证接口直接开放到公网。

Ollama 官方云模型是另一种方式：使用官方账号和 API，不需要自己租 GPU 服务器。其鉴权和模型名称与上述自建服务模板不同，按实际选用方式另行配置。

## 首次安装和更新

克隆主仓库后，在本目录安装与子模块对应的运行包：

```powershell
.\setup.cmd
```

先退出正在运行的 Pi 会话，再更新到官方最新 stable 并同步运行包：

```powershell
.\update.cmd
```

更新完成后，在父仓库提交 `PiAgent/upstream`、`PiAgent/package.json` 和 `PiAgent/package-lock.json`，再推送。
仅执行 `git submodule update --remote` 会改变源码提交；此后要运行 `setup.cmd` 同步运行包。
setup/update 会保留已有 `.pi-agent` 配置和凭据；首次安装使用 `config` 下的模板。
如果更新中断，重新运行 `setup.cmd` 完成当前子模块版本的安装。

`.pi-agent`、`.npm-cache`、`node_modules` 和环境变量文件已加入 `.gitignore`。不要分享 `.pi-agent/auth.json`，其中可能保存登录凭据。

官方资料：[Pi](https://pi.dev/) · [Pi 模型配置](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/models.md) · [Ollama](https://docs.ollama.com/) · [Ollama Cloud](https://docs.ollama.com/cloud)

## Seed Audio 1.5 双人短播客

在[火山方舟控制台](https://ark.volcengine.com/region:cn-beijing/apiKey)获取有权使用 Seed Audio 1.5 的方舟通用 API Key，在本机创建 `.pi-agent/.env.seedaudio`，填入一行

```dotenv
SEED_AUDIO_API_KEY=你的方舟通用密钥
```

保留原来的 `.env.ark` 和 `.env.doubao`。程序优先读取同名环境变量和上述独立文件，未配置时尝试 ARK_API_KEY。Agent Plan 专属密钥可能返回 401。语音播客的 DOUBAO_SPEECH_API_KEY 不用于此接口。

在 Pi 中执行 `/reload` 后使用 `/seed-audio`，默认读取 [ECS 短稿](scripts/SeedAudio/ecs.txt)，目标约 20 秒，实际时长由模型决定。也可以输入 `/seed-audio 你的提示词`。首次生成需要确认，可能产生费用。相同提示词和模型参数复用本地 MP3，文件位于 `output/speech/seed-audio/`，不会自动播放。

命令行运行 `node scripts/SeedAudio/generate.mjs --synthesize` 会直接授权一次缺失缓存的生成。去掉 `--synthesize` 只查缓存。[方舟音频生成 API](https://docs.volcengine.com/docs/ark/generate-audio-api?lang=zh)

## 游戏音效 · Stable Audio Open 1.0

使用 Node.js 的 Replicate SDK，复用 MiniMax 的 `.pi-agent/.env.replicate`。在 Pi 里运行 `/reload` 或重启加载扩展。

- `/sfx check` 只查询固定版本，检查令牌和访问权限，不创建预测。
- `/sfx` 打开提示词输入框，回车生成，Esc 取消。
- `/sfx last` 显示最近的音效，不提交生成。点击播放、停止或打开文件夹。
- `/sfx hover` 读取 `config/ui-hover.json`，保留原文件并从首个明显起音裁出 80 ms、峰值约 -20 dBFS 的单声道 WAV。
- `/sfx soft glass chime, single note` 使用自定义英文提示词，默认请求 1 秒，保留模型实际输出。也可以在交互式 Pi 中用中文要求调用 `game_sfx` 工具，指定提示词和时长。

- `/sfxconfig` 交互调整自定义时长和随机种子、通用步数和引导强度、悬停裁剪长度和峰值。保存到 `.pi-agent/game-sfx.json`，不生成，不计费。

`/sfx` 生成命令和 `game_sfx` 工具直接提交 Replicate 付费任务，不再二次确认。文件保存在 `output/GameSFX/`。模型版本固定在 `scripts/GameSFX/generate.mjs`。离线测试命令为 `node --test scripts/GameSFX/sfx.test.mjs`。

## Sculta 三维建模

在 Pi 里直接描述建模任务，例如“用 Sculta 做一个 120 × 80 × 6 毫米的底板，中心开直径 20 毫米的通孔，导出 GLB 和 PNG”。扩展按需启动子模块自带的 WASM MCP 服务，无需单独启动 Blender。导出 .blend 时需要本地 Blender，可用 BLENDER_BIN 指定路径。

- `/sculta check` 检查连接及四个工具的注册情况。
- `/sculta demo` 在独立场景里生成 GLB 和 PNG，不改变当前模型。
- `sculta_eval`、`sculta_inspect`、`sculta_tx`、`sculta_export` 在同一会话中共享场景。退出、重载或中止正在执行的调用会清空临时场景。输出目录为 `PiAgent/output/Sculta`。
- 在 PiAgent 目录执行 `node scripts/test-sculta.mjs` 可使用本机 Blender 做完整导出测试。

## TopoTopo 程序化建模

使用 Node.js 22.18 或更新版本。首次安装运行 `setup.cmd`，它会初始化 `topotopo` 子模块并按其锁文件安装运行依赖。已有 Pi 环境也可在 PiAgent 目录执行 `git submodule update --init -- topotopo` 和 `npm ci --prefix topotopo --omit=dev --ignore-scripts`。首次调用时扩展会按需启动子模块的 MCP 服务。

- 在已运行的 Pi 中执行 `/reload`。用 `/topotopo check` 检查连接，`/topotopo demo` 生成独立节点图、GLB 和 PNG。
- 例如“用 TopoTopo 创建一组等距立柱，保留独立构件名，检查拓扑并导出 GLB 和俯视图”。
- 工作目录为 `PiAgent/output/TopoTopo`，素材放入 `inputs/`，节点图保存在 `graphs/`，成品默认放在 `exports/`。节点图在会话结束后仍保留。项目输出不加入版本控制。
- 见 [工具用法](.pi/skills/topotopo/SKILL.md)。在 PiAgent 目录运行 `node scripts/test-topotopo.mjs` 可检查九个工具以及 Sculta 共存情况。

## MapSynth 材质生成工具包

输入 `/MapSynth` 查看用法，或输入 `/MapSynth 生成 4K 锈钢，种子 17` 让 Pi 调用材质工具。小写 `/mapsynth` 同样可用。

在 Pi 里说“生成一块锈迹斑驳的钢板，先看 512 预览”或“用种子 17、锈蚀强度 0.5 输出 4K 锈钢”。工具在本机 CPU 上运行，首次构建需要 Rust 1.95+、Cargo 和相应的本机链接工具。已有会话可通过 `/reload` 加载扩展。

- `/mapsynth check` 检查子模块并编译工具，`/mapsynth demo` 生成 512 像素锈钢示例。
- `mapsynth_generate` 支持锈钢、树皮、岩石、森林地面、泥地落叶。每次写入 `output/MapSynth` 下的新目录，含参数、五张贴图、预览图。
- 在 PiAgent 下运行 `node scripts/test-mapsynth.mjs` 测试全部材质。见 [技能说明](.pi/skills/mapsynth/SKILL.md) 和 [构建说明](tools/mapsynth-kit/README.md)。
