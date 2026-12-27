# 工作台架构

~~~mermaid
flowchart LR
  Browser[浏览器] -->|HTTP 同源| Go[Go 8092 或 8093]
  Go -->|lib/pq| PG[(PostgreSQL)]
  Account[frontend/account] --> Embed[assets.go]
  World[frontend/src + Three.js] --> Vite
  Shared[FormScribeUI C++] -->|Emscripten| WASM
  WASM --> Vite
  Vite -->|dist| Embed
  Embed --> Go
~~~

## 请求与数据

1. Go 先提供账号页。注册和登录由 backend/auth.go 处理，密码经 bcrypt 校验，服务仅向浏览器发放随机会话 Cookie。
2. 进入 /api/user/world/ 后，Go 对页面和资源做会话检查。浏览器执行 Three.js，加载聊天及标签布局模块。
3. 便签由服务生成所有者标识。账号表、私人便签和字段示例存放在 pb_catalog。管理员使用独立的会话集合与接口前缀。
4. 聊天状态由浏览器内的 C++ 控制器持有，刷新后清空。服务重启会清空登录会话，数据库记录保留。

## 仓库边界

主仓库负责 backend、database、scripts、.vscode 和资源嵌入。frontend 是 ThreeJSFormScribe 的固定提交。upstream 是 PocketBase 官方参考提交。外部 FormScribeUI 通过联接参与 WASM 构建。UE 插件和 RmlUi 渲染器在各自的工程维护。
