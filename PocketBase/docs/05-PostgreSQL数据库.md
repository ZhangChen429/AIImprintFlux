# PostgreSQL 连接与初始化

下列步骤只用于全新的本机 PostgreSQL 集群。已有实例应先备份 pb_catalog、应用角色及授权。不要重放初始化，脚本遇到重名角色或表会回滚。SQL 包含 psql 的相对文件命令，请从 PocketBase 目录使用 psql。

~~~powershell
psql -h 127.0.0.1 -p 5432 -U postgres -d postgres -f database/bootstrap.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d postgres
~~~

在 psql 内执行以下命令，为应用角色设置强随机密码。按提示输入，避免写入脚本或命令历史。

~~~sql
SET password_encryption = 'scram-sha-256';
\password pb_catalog_app
\q
~~~

接着以实际启动 Go 的 Windows 用户运行下列脚本，在隐藏提示中再次输入相同密码。

~~~powershell
.\scripts\save-credential.ps1
~~~

脚本使用 CurrentUser DPAPI，在 %LOCALAPPDATA%\PocketBaseCatalog 创建 catalog.dpapi，已有凭据不会被覆盖。其他实例可设置 PB_PG_PORT，例如 55482，保存时同时使用 -Port 55482，对应 catalog-55482.dpapi。默认使用 5432。不要复制旧用户的凭据到新机器。

Go 的 backend/internal/catalog/db.go 用 database/sql 与 lib/pq 建立连接池，启动时 Ping 并检查表访问权限。仅连接 127.0.0.1 的 postgres 库，当前本机连接关闭 TLS。建议本机使用 SCRAM 认证。连接失败时检查端口、角色权限、当前 Windows 用户和凭据文件。

| 对象 | 用途 |
| --- | --- |
| pb_catalog.accounts | 普通与管理员账号，应用仅能读取和插入普通注册字段 |
| pb_catalog.private_notes | 按 owner_key 隔离的便签，应用可读和新增 |
| pb_catalog.fields | 只读字段示例，初始化只放两条演示元数据 |

新库不包含管理员。仅在隔离的全新实例中可先注册一个专用账号，退出后由数据库所有者核对账号 ID 并将该行 kind 更新为 admin，再从 /admin/ 登录。勿提升日常账号。历史 public.pocketbase_ui_pages 属于可选参考数据，应用不依赖它。

备份可用 pg_dump -Fc -n pb_catalog，输出到仓库外的受保护目录。恢复时先准备应用角色，再在独立空库用 pg_restore 验证结构、权限和条数，切勿对现有库直接覆盖。密码轮换后重新保存本机凭据。
