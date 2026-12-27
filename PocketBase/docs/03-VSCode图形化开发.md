# 用 VS Code 调试和部署

选择「文件 → 打开文件夹」，定位到 PocketBase。打开上一级目录时，VS Code 不会自动应用子目录内的工作区任务。在扩展面板搜索 @recommended 并安装下列扩展。

| 扩展 | 本机核对版本 | 作用 |
| --- | --- | --- |
| [Go](https://marketplace.visualstudio.com/items?itemName=golang.Go) · golang.go | 0.58.0 | gopls 补全、Go 测试和 Delve 断点 |
| [Task Explorer](https://marketplace.visualstudio.com/items?itemName=spmeesseman.vscode-taskexplorer) · spmeesseman.vscode-taskexplorer | 3.2.1 | 左侧面板按组展示任务 |

推荐配置不锁定插件版本。用命令面板的 Go: Install/Update Tools 安装 gopls 和 dlv。建议先在终端确认 go version、node -v 和 npm.cmd -v。

## 日常操作

1. 首次完成数据库和外部库配置后，在 Task Explorer → vscode → 项目选择「首次编译（服务停止时）」，再选择「启动并打开工作台 8092」。没有面板时可用「终端 → 运行任务」。
2. 调试时在 backend/main.go 的处理函数里点击行号左侧，选择「Go 三维工作台 · 调试 8093」，按 F5。预任务先生成页面，Delve 用 vscodedebug 标签构建。打开 8093 并重新登录。Shift+F5 结束调试。
3. Ctrl+Shift+B 生成 bin/server.next.exe，保留运行中的 8092。更新正式服务用「重新编译并部署 8092」，会重启该服务，用户需重新登录。停止服务任务不结束调试进程或 Vite。
4. Go 组提供检查及账号数据库集成测试。WebGL 组的 5173 用于预览，账号流程要在 8092 或 8093 验证。改动共享 C++ 后运行「从源码重建 WASM」。
5. 状态任务显示监听端口和进程路径。发现端口被其他项目占用时应先确认归属，不要直接结束陌生进程。

## 配置对应关系

extensions.json 推荐扩展。settings.json 按连字符分组，限制重复发现任务和外部目录扫描。tasks.json 调用 scripts/vscode.ps1。launch.json 关联隐藏的准备任务与浏览器启动入口。调试与常规服务默认共享数据库，Cookie 名不同。隔离测试使用单独的 PB_PG_PORT 和对应凭据。
