---
name: topotopo
description: 使用 TopoTopo 生成和编辑程序化节点图，处理建筑构件、批量实例、地形、场景组合、网格检查、预览与导出。
---

用户指定 TopoTopo 或任务需要程序化节点图时，使用 Pi 扩展的 topotopo 工具。常规实体建模仍优先 Sculta。

默认单位为米，Y 轴向上。项目目录为 PiAgent/output/TopoTopo。用 topotopo_inputs 查看 inputs 中的素材，用 topotopo_catalog 搜索节点，用 topotopo_help 查询节点参数或主题 graph。

先用 topotopo_graphs 的 list 或 get 核对已有图。新图使用独立名称。调用 topotopo_build 时传入 name 和 graph，例如

```json
{"name":"panel01","graph":{"nodes":{"wall":{"type":"box","params":{"size":[4,3,0.2]}}},"output":"wall"}}
```

用 topotopo_edit 的 name、ops 修改图。后续 topotopo_inspect、topotopo_render 和 topotopo_export 的 graph 参数填写图名。检查 topology 和 scene，预览图用 save_to，模型用 path，均使用 exports 下的相对路径。保留用户输入文件和已有成果。

运行 /topotopo check 检查连接，/topotopo demo 输出独立示例。更多用法见 [项目说明](../../../topotopo/README.md)。
