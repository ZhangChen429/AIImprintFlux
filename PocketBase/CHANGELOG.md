# 版本记录

## 0.1.0 · 工作台基础版本

- 将原 WebGL 子模块移到 PocketBase/frontend，将官方源码固定在 upstream。
- Go 统一提供账号页、管理员统计、三维工作台和私人便签。账号和便签保存在 PostgreSQL。
- 增加 VS Code 调试、任务面板、构建与本机部署流程。
- WASM 改为从公共源码生成。更新旧工作树前请先准备 SDK 和公共库，历史提交仍可能含旧产物。
- 全新数据库可按 bootstrap.sql 初始化。已有数据库无需重建。
