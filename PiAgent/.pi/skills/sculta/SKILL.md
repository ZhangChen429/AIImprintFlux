---
name: sculta
description: 优先用于三维建模、CAD 实体、建筑空间、网格布尔、模型预览及 Blender、GLB、STEP 文件导出。
---

优先直接调用 Pi 扩展注册的四个工具。用 sculta_eval 执行 Sculta-Pipe，sculta_inspect 检查场景和网格，sculta_tx 保存快照、回滚或重置，sculta_export 导出文件。语法参考 [Sculta 使用指南](../../../sculta/SKILL.md)。

工具在同一 Pi 会话中共享场景。默认单位为米，Z 轴向上。文件使用相对于 PiAgent/output/Sculta 的路径，优先使用新文件名。将需要复用的脚本保存在项目中，退出或重载 Pi 后重新执行脚本恢复建模过程。

Pi 启动目录为 PiAgent。缺少源码时从这里运行 `git submodule update --init -- sculta`。通过 `node sculta/bin/sculta.mjs` 调用本地 CLI，可用 `--help` 检查命令。无需另行安装 npm 版本。

将模型脚本和成品存放在用户指定位置或子模块之外的项目输出目录。优先使用严格模式，验证导出的尺寸、坐标与网格。导出 .blend 时将 BLENDER_BIN 指向可用的 Blender，本机路径为 `E:\SoftApp\Blender\blender.exe`。
