# FormScribe Web 三维工作台

Windows 本机开发版 v0.1.0。普通用户可以注册、登录、进入工厂或仓库、使用本地聊天预览和保存私人便签。管理员使用独立入口查看统计。Go 将网页嵌入一个可执行文件，运行时仅连接 PostgreSQL。

## 从源码启动

1. 克隆 AIImprintFlux 的 feature/pocketbase-workspace 分支，在主仓库根目录执行下列命令。只初始化本项目需要的子模块。
2. 按[开发环境](docs/02-开发环境搭建.md)准备公共库与 Emscripten。按[数据库](docs/05-PostgreSQL数据库.md)配置本机数据库和当前用户凭据。已有实例请跳过初始化。
3. 在 PocketBase 文件夹运行构建和启动脚本，或打开 [VS Code 任务面板](docs/03-VSCode图形化开发.md)。

~~~powershell
git submodule update --init -- PocketBase/frontend PocketBase/upstream
cd PocketBase
.\scripts\build.ps1
.\scripts\start.ps1
~~~

[用户入口](http://127.0.0.1:8092/) · [管理员概览](http://127.0.0.1:8092/admin/) · [调试入口](http://127.0.0.1:8093/)

只监听回环地址。使用 127.0.0.1，服务会检查 Host 和 Origin。禁止直接将当前 HTTP 配置暴露到公网。仓库不含账号、数据库、凭据、编译结果或本机目录联接。

## 阅读顺序

| 目标 | 文档 |
| --- | --- |
| 了解演进与边界 | [项目背景](docs/01-项目背景.md) · [架构图](ARCHITECTURE.md) · [版本记录](CHANGELOG.md) |
| 开发接口 | [Go 后端](docs/04-Go后端架构.md) · [PostgreSQL](docs/05-PostgreSQL数据库.md) |
| 修改界面 | [WebGL](docs/06-WebGL前端架构.md) · [公共库](docs/07-FormScribe公共库.md) |
| 验证更新 | [构建部署](docs/08-编译与部署.md) · [后续计划](docs/09-后续开发路线.md) |

upstream 是官方 PocketBase 参考仓库。日常编译只需要 frontend 和外部公共库。目录名称保留了项目演进历史。
