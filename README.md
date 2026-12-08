# zentao-api-mcp

禅道 (ZenTao) **17.6.2** 的 MCP (Model Context Protocol) Server —— 让 Claude Desktop、VS Code 等 MCP 客户端直接操作禅道的产品、需求、Bug、执行、任务、项目与用户。

内部基于禅道 RESTful **v1** 接口（`/api.php/v1`）：自动登录、Token 缓存（默认 15 分钟）、401 自动重登、请求超时保护，压缩混淆后的单文件产物开箱即用。

## 工具一览（18 个）

### 产品

| 工具 | 说明 |
| --- | --- |
| `product_list` | 分页获取产品列表（ID/名称/类型/状态） |
| `product_detail` | 按产品ID获取产品详情 |

### 需求（Story）

| 工具 | 说明 |
| --- | --- |
| `story_list` | 按产品分页获取需求列表 |
| `story_detail` | 按需求ID获取需求详情（描述/验收标准） |
| `story_create` | 在产品下创建需求 |

### 缺陷（Bug）

| 工具 | 说明 |
| --- | --- |
| `bug_list` | 按产品分页获取 Bug 列表 |
| `bug_detail` | 按 Bug ID 获取详情与重现步骤 |
| `bug_create` | 在产品下创建 Bug（影响版本缺省 `trunk`） |
| `bug_resolve` | 解决 Bug：`fixed / notrepro / bydesign / duplicate / external / postponed / willnotfix / tostory` |

### 执行（Execution）

| 工具 | 说明 |
| --- | --- |
| `execution_list` | 分页获取执行列表，可按项目过滤 |
| `execution_detail` | 按执行ID获取详情（周期/进度/所属项目） |

### 任务（Task）

| 工具 | 说明 |
| --- | --- |
| `task_list` | 按执行分页获取任务列表 |
| `task_detail` | 按任务ID获取任务详情 |
| `task_create` | 在执行下创建任务 |
| `task_finish` | 完成任务（记录消耗工时/剩余工时） |

### 项目（Project）

| 工具 | 说明 |
| --- | --- |
| `project_list` | 分页获取项目列表 |
| `project_detail` | 按项目ID获取项目详情 |

### 用户

| 工具 | 说明 |
| --- | --- |
| `user_list` | 分页获取用户列表（用于确定 assignedTo） |

## 环境要求

- Node.js: ^22.18.0 或 ^24.11.0 或 >=26.0.0（与 package.json `engines` 一致）
- 禅道 17.6.2（账号需开通 API 访问权限）

## 版本兼容

服务端代码会自动适配新旧两代禅道 RESTful API 的差异，无需额外配置：

| 场景 | 处理方式 |
| --- | --- |
| 写操作路由 | 优先旧版嵌套路由（如 `POST /products/{id}/bugs`），收到 404/405 自动改用新版扁平路由（如 `POST /bugs` + body 带 `productID`）重试 |
| HTTP 方法 | `bug_resolve` / `task_finish` 优先 PUT，405 时自动回退 POST |
| 分页参数 | 对外统一 `page`/`limit`，内部映射为实际生效的 `pageID`/`recPerPage` |
| 任务字段 | 完成任务自动补齐 `realStarted` / `finishedDate`（新版必填，旧版忽略） |

## 安装

```bash
npm install -g zentao-api-mcp
```

## 配置

凭据仅通过环境变量注入，请勿写入代码或提交到仓库。

### 必需

| 变量 | 说明 |
| --- | --- |
| `ZENTAO_URL` | 禅道访问地址，如 `https://zentao.example.com` |
| `ZENTAO_ACCOUNT` | 禅道账号（需有 API 权限） |
| `ZENTAO_PASSWORD` | 禅道密码 |

### 可选（不配置即使用默认值）

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `ZENTAO_TOOLS` | `all` | 启用的工具范围：`all` 或逗号分隔的分组名/工具名，如 `bugs,task_list`；分组：`products/stories/bugs/executions/tasks/projects/users` |
| `ZENTAO_TIMEOUT_MS` | `15000` | 单次 API 请求超时（毫秒） |
| `ZENTAO_TOKEN_TTL_MS` | `900000` | Token 缓存时长（毫秒） |
| `ZENTAO_PAGE_SIZE` | `20` | 列表工具单页条数（1-100） |

## 在 MCP 客户端中使用

### Claude Desktop（`claude_desktop_config.json`）

```json
{
  "mcpServers": {
    "zentao": {
      "command": "npx",
      "args": ["-y", "zentao-api-mcp"],
      "env": {
        "ZENTAO_URL": "https://zentao.example.com",
        "ZENTAO_ACCOUNT": "your-account",
        "ZENTAO_PASSWORD": "your-password",
        "ZENTAO_TOOLS": "bugs,stories"
      }
    }
  }
}
```

### VS Code（`settings.json`）

```json
{
  "mcp": {
    "servers": {
      "zentao": {
        "command": "npx",
        "args": ["-y", "zentao-api-mcp"],
        "env": {
          "ZENTAO_URL": "https://zentao.example.com",
          "ZENTAO_ACCOUNT": "your-account",
          "ZENTAO_PASSWORD": "your-password",
          "ZENTAO_TOOLS": "bugs,executions,tasks"
        }
      }
    }
  }
}
```

## 本地开发

```bash
npm install      # 安装依赖
npm run build    # tsdown 压缩打包 + 混淆 -> dist/index.js
npm run smoke    # MCP stdio 握手回归：工具列表/过滤、zod 入参校验、调用错误链路（不触达真实禅道）
npm start        # 运行打包产物
npm run dev      # watch 模式构建
```

## License

MIT
