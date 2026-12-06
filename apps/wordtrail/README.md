# Wordtrail · 英语故事练习

用目标单词生成英文短文，通过场景图和单词提示练习复述。后端使用 Go，网页使用原生 HTML、CSS 和 JavaScript，账号、故事和复习次数存储在本机的 BoltDB 数据库中。

## 启动

需要 Go 1.25 或更高版本。在本目录运行：

```bash
go run .
```

打开 [http://127.0.0.1:8080](http://127.0.0.1:8080)。访客可以阅读港口示例、切换译文并练习复述。注册后可以保存复习进度，配置 Ollama 后即可生成新故事。

## 零基础学后端

先用页面里的「完成本次复习」理解一条完整的请求。网页负责显示文字和按钮，Go 后端负责认出当前用户、找到这篇故事并更新次数，数据库负责把新次数留到下次访问。Ollama 只在生成新故事时参与，所以前几节可以直接用内置示例练习。

```mermaid
sequenceDiagram
    participant B as 浏览器
    participant G as Go 后端
    participant D as BoltDB
    B->>G: POST /api/stories/harbor/review
    G->>D: 查登录会话，更新该用户故事的复习次数
    D-->>G: 保存成功
    G-->>B: 200 和更新后的故事 JSON
    Note over B: 页面显示新的复习次数
```

### 1. 看见一次 HTTP 请求

打开终端运行下面这条命令。浏览器打开网页时也在发请求，`curl` 让你直接看到后端返回的内容。

```bash
curl -i http://127.0.0.1:8080/api/state
```

第一行会看到状态码 `200`，表示请求成功。响应体是 JSON，也就是前后端交换的数据。这个终端请求没有带登录 Cookie，所以 `user` 是空字符串，`stories` 里有访客也能看到的港口示例。在 [main.go](main.go) 中先找 `routes()` 里的 `GET /api/state`，再读 `state()`，看看 Go 是怎么决定返回哪些故事的。

### 2. 跟踪一次数据库写入

在网页注册一个练习账号，打开港口示例，点击「开始背诵」和「完成本次复习」。在浏览器开发者工具的 **Network（网络）** 面板里可以看到发往 `/api/stories/harbor/review` 的 `POST` 请求。看看响应里 `reviews` 的值，再刷新网页确认次数还在。

按调用顺序读代码：

| 代码位置 | 这一段做什么 |
| --- | --- |
| [web/app.js](web/app.js) 中的复习按钮与 `api()` | 发送请求，用返回结果更新页面 |
| [main.go](main.go) 中的 `routes()` | 按 HTTP 方法和路径把请求交给对应的处理函数 |
| [main.go](main.go) 中的 `currentUser()` 与 `review()` | 用 Cookie 对应的会话确认身份，在这个人的故事中查找目标 |
| [main.go](main.go) 中的 `updateAccount()` | 在一次数据库写事务里读出记录、改次数、保存记录 |

可以在未登录的终端里再做同一次请求，观察返回的 `401`。这能直观看到为什么只知道故事 ID 还不能修改复习次数。

```bash
curl -i http://127.0.0.1:8080/api/stories/harbor/review \
  -H 'Content-Type: application/json' -d '{}'
```

### 3. 理解 BoltDB 和 MySQL 的区别

当前的 BoltDB 由 Go 直接打开一个本地文件，按键读取记录。比如账号名是一个键，对应的记录包含该用户的密码哈希和故事。MySQL 是单独运行的数据库服务，Go 通过连接访问它。MySQL 把数据组织成表，通常用 SQL 查询和更新。

用这个项目学 MySQL 时，可以先用两张表理解关系。每个用户可有多篇故事，所以每篇故事用 `user_id` 指向所属用户。每个用户导入的港口示例也可以各有一行。

| 可以练习设计的表 | 关键字段 | 一行代表什么 |
| --- | --- | --- |
| `users` | `id`、`username`、`password_hash` | 一个账号 |
| `stories` | `id`、`user_id`、`title`、`reviews` | 用户收藏的一篇故事 |

之后可以在独立的 MySQL 练习库中建表、插入几条演示记录，练习用 `SELECT` 按用户查故事，再用 `UPDATE` 为指定用户的一篇故事增加一次复习。等这两条 SQL 的结果能解释清楚，再考虑把 Go 的数据库访问接到 MySQL。

### 4. 最后跟踪一次 AI 请求

配置好 Ollama 后，生成一篇短文。先在 [main.go](main.go) 找 `createStory()`，看 Go 如何检查单词数量和难度。再到 [story.go](story.go) 读 `generate()`，看 Go 如何向 Ollama 发送提示词、读取模型返回的 JSON，并检查目标词是否齐全。回到 `createStory()` 就能看到验证通过后何时保存故事。

## 连接 Ollama

启动可用的 Ollama 服务，用 `ollama list` 查看已安装的模型，再把环境变量 `OLLAMA_MODEL` 设为具体模型标签。应用调用 Ollama 的 [Chat API](https://docs.ollama.com/api/chat)，要求返回 JSON。生成后，Go 后端检查每个目标词是否出现在英文正文中，并核对词义是否齐全。

```bash
OLLAMA_MODEL='实际模型标签' go run .
```

Ollama 默认地址为 `http://127.0.0.1:11434`。若使用仓库 [Ollama](../../Ollama/README.md) 下的 SSH 隧道，原生 API 地址改为 `http://127.0.0.1:11435`。

```bash
OLLAMA_URL=http://127.0.0.1:11435 OLLAMA_MODEL='实际模型标签' go run .
```

## 学习流程

1. 输入 1–12 个英文单词，选择 A2、B1 或 B2。
2. 生成后阅读短文，查看高亮单词、释义和可切换的中文译文。
3. 点击「开始背诵」隐藏原文和译文，保留图片或场景符号与单词列表。
4. 核对原文，或在背诵模式中点击「完成本次复习」保存次数。每篇文章可以在「我的故事」中重新打开。

示例短文使用内置水彩插图。新生成的短文使用模型选出的三个场景符号和中文场景描述，不依赖额外图片服务。

## 运行配置

| 环境变量 | 默认值 | 用途 |
| --- | --- | --- |
| `ADDR` | `127.0.0.1:8080` | 监听地址 |
| `WORDTRAIL_DB` | `wordtrail.db` | 数据文件路径 |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Ollama 原生 API 根地址 |
| `OLLAMA_MODEL` | 空 | 设置后启用短文生成 |
| `COOKIE_SECURE` | 空 | 通过 HTTPS 提供服务时设为 `1` |

该版本默认用于本地体验。密码以 bcrypt 哈希保存，登录会话默认有效期为七天。
