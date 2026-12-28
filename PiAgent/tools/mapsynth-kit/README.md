# MapSynth Kit

上游位于 PiAgent/mapsynth。本目录保存 Rust 适配器、锈钢配方和材质球渲染器。修改配方无需修改上游。使用 Rust 1.95+。在 PiAgent 目录运行以下 PowerShell 命令。

```powershell
git submodule update --init -- mapsynth
node scripts/test-mapsynth.mjs
```

Pi 会自动构建并在 output/MapSynth 下创建独立输出目录。直接调用时先进入空的输出目录，避免覆盖同名文件。命令参数依次为材质、边长、种子、锈蚀强度，非金属忽略最后一项。

```powershell
$exe = (Resolve-Path tools/mapsynth-kit/target/release/mapsynth-kit.exe).Path
$folder = New-Item -ItemType Directory ("output/MapSynth/manual-" + [guid]::NewGuid())
Push-Location $folder.FullName
try { & $exe rust_steel 4096 17 0.5 } finally { Pop-Location }
```

bark_preview.rs 保留旧版 4K 柳树皮预览功能，读取当前目录下的 Bark-4K。新工具统一使用 steel_preview.rs 渲染全部材质。预览为近似光照，未验证无缝平铺。
