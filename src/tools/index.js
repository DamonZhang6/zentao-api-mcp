// 工具注册中心：汇总各领域模块，按 ZENTAO_TOOLS 配置过滤启用的工具
import { LOG_PREFIX, TOOL_SELECTION } from '../config.js';
import * as bugs from './bugs.js';
import * as executions from './executions.js';
import * as products from './products.js';
import * as projects from './projects.js';
import * as stories from './stories.js';
import * as tasks from './tasks.js';
import * as users from './users.js';

/** 领域分组与对应工具模块 */
const GROUPS = [
  ['products', products],
  ['stories', stories],
  ['bugs', bugs],
  ['executions', executions],
  ['tasks', tasks],
  ['projects', projects],
  ['users', users],
];

/** 校验配置中的 token 是否为合法分组名或工具名 */
function isKnownToken(token) {
  return GROUPS.some(([group, mod]) => group === token || mod.tools.some((tool) => tool.name === token));
}

/** 解析启用的工具条目：分组名启用整组，工具名启用单个工具 */
function resolveEnabled() {
  if (TOOL_SELECTION.all) {
    return GROUPS.flatMap(([group, mod]) =>
      mod.tools.map((tool) => ({ group, ...tool, handler: mod.handlers[tool.name] })),
    );
  }
  const { tokens } = TOOL_SELECTION;
  const unknown = tokens.filter((token) => !isKnownToken(token));
  if (unknown.length > 0) {
    console.warn(`${LOG_PREFIX} ZENTAO_TOOLS 中的无效项将被忽略: ${unknown.join(', ')}`);
  }
  const selected = new Set(tokens);
  const enabled = [];
  for (const [group, mod] of GROUPS) {
    for (const tool of mod.tools) {
      if (selected.has(group) || selected.has(tool.name)) {
        enabled.push({ group, ...tool, handler: mod.handlers[tool.name] });
      }
    }
  }
  return enabled;
}

const ENABLED = resolveEnabled();

/**
 * 将启用的工具注册到 McpServer（SDK 高层 API，含 zod 入参自动校验）。
 * 工具执行异常由 McpServer 统一转换为 isError 响应。
 * @param {import('@modelcontextprotocol/sdk/server/mcp.js').McpServer} mcpServer MCP 服务实例
 */
export function registerEnabled(mcpServer) {
  for (const entry of ENABLED) {
    mcpServer.registerTool(entry.name, { description: entry.description, inputSchema: entry.shape }, async (args) => {
      const result = await entry.handler(args ?? {});
      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    });
  }
}

/** 启用工具数量（为零表示配置错误） */
export function enabledCount() {
  return ENABLED.length;
}

/** 启动横幅文案：启用数量与分组 */
export function summarize() {
  const groups = [...new Set(ENABLED.map((entry) => entry.group))];
  return `${ENABLED.length} 个工具 (分组: ${groups.join(', ')})`;
}
