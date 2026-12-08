#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { LOG_PREFIX, SERVER_NAME, SERVER_VERSION, missingEnvKeys } from './config.js';
import { registerEnabled, summarize, enabledCount } from './tools/index.js';

// 凭据仅通过环境变量注入，绝不写入代码或提交到仓库；缺失时启动即失败
const missing = missingEnvKeys();
if (missing.length > 0) {
  console.error(`${LOG_PREFIX} 缺少必需的环境变量: ${missing.join(', ')}，进程退出`);
  process.exit(1);
}

// 一个工具都没启用视为配置错误，快速失败
if (enabledCount() === 0) {
  console.error(`${LOG_PREFIX} 没有任何启用的工具，请检查 ZENTAO_TOOLS 配置，进程退出`);
  process.exit(1);
}

// 工具启用统计横幅（stderr 输出，不占用 stdio 协议通道）
console.error(`${LOG_PREFIX} 已启动: ${summarize()}`);

// SDK 高层 API（低层 Server 已弃用）：registerTool 带来 zod 入参自动校验
const mcpServer = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION });
registerEnabled(mcpServer);

const transport = new StdioServerTransport();
await mcpServer.connect(transport);
