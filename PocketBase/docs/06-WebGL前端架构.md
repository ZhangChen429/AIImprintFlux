# WebGL 界面

frontend 对应独立的 ThreeJSFormScribe 仓库。登录和管理页在 account/，会话菜单在 src/session.ts。Vite 的生产基路径必须为 /api/user/world/，否则模型和脚本会指向错误路径。

- src/main.ts 负责 Three.js、相机与场景切换。plant.ts 和 warehouse.ts 分别维护工厂与仓库，public/gate.glb 是随场景分发的模型资产。
- src/copilot.ts 和 copilot.css 组织 DOM、Deep Chat 和输入。消息与会话操作委托给 WASM，当前仅有本地预览回复。
- src/warehousePins.ts 将三维点投影到屏幕，公共库负责筛选可见标签。

Vite 热更新使用 5173，只验证界面。完整的受保护流程需要 Go 服务。修改前端后重新构建，刷新浏览器不会更新已嵌入的旧二进制。
