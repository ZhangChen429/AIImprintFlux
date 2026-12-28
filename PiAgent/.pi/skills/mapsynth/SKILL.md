---
name: mapsynth
description: MapSynth 材质生成工具包。使用 /MapSynth 或 /mapsynth 生成程序化 PBR 材质、锈蚀金属、树皮、岩石、林地和落叶泥地贴图及材质球预览。
---

调用 mapsynth_generate。material 选 rust_steel、bark、rock_face、forest_floor 或 mud_leaves。size 支持 512、1024、2048、4096。未指定时先用 512，用户指定 4K 时直接用 4096。seed 默认为 17，树皮旧示例用 7。仅锈钢可选 rust，0 到 1 表示锈蚀强度，默认 0.5。同一参数跨分辨率可能有细节差异。

每次输出到 PiAgent/output/MapSynth 独立目录。展示 preview.png，附输出目录。diff 为 sRGB，nor_gl 为 OpenGL 法线，rough 为粗糙度，metal 为金属度，disp 为 16 位相对高度。后四项用非颜色数据读取。天然非金属的 metal 为全黑。预览使用近似灯光，不保证无缝平铺。建模使用 sculta，贴图生成不会自动绑定到网格。
