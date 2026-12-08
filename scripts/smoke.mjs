#!/usr/bin/env node
/**
 * 功能冒烟测试：以伪造凭据启动打包产物(dist/index.js)，
 * 走标准 MCP stdio 握手验证 initialize / tools/list / tools/call 与 ZENTAO_TOOLS 过滤逻辑。
 * 全程不触达真实禅道（凭据为假，仅覆盖本地逻辑与错误路径）。
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SERVER_PATH = fileURLToPath(new URL('../dist/index.js', import.meta.url));
const PREFIX = '[smoke]';

/** 以伪造凭据启动子进程，可附加额外环境变量覆盖 */
function spawnServer(extraEnv = {}) {
  return spawn('node', [SERVER_PATH], {
    env: {
      ...process.env,
      ZENTAO_URL: 'http://zentao.invalid',
      ZENTAO_ACCOUNT: 'smoke-account',
      ZENTAO_PASSWORD: 'smoke-password',
      ...extraEnv,
    },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
}

/** 完成 MCP 握手并返回 tools/list 的工具名列表 */
async function fetchToolNames(extraEnv = {}) {
  const child = spawnServer(extraEnv);
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    stdout += chunk;
  });
  child.stderr.on('data', (chunk) => {
    stderr += chunk;
  });

  const frames = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'smoke', version: '0.0.0' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
  ].map((frame) => JSON.stringify(frame)).join('\n');
  child.stdin.write(`${frames}\n`);

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`tools/list 超时。stderr: ${stderr.slice(0, 400)}`));
    }, 10_000);
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.stdout.on('data', () => {
      for (const line of stdout.split('\n')) {
        if (!line.trim()) continue;
        let message;
        try {
          message = JSON.parse(line);
        } catch {
          continue; // 忽略无法解析的行
        }
        if (message.id !== 2) continue;
        clearTimeout(timer);
        child.kill();
        resolve(message.result.tools.map((tool) => tool.name));
        return;
      }
    });
  });
}

/** 完成 MCP 握手后调用指定工具，返回 { isError, text } */
async function callTool(toolName, args, extraEnv = {}) {
  const child = spawnServer(extraEnv);
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    stdout += chunk;
  });
  child.stderr.on('data', (chunk) => {
    stderr += chunk;
  });

  const frames = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'smoke', version: '0.0.0' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: toolName, arguments: args } },
  ].map((frame) => JSON.stringify(frame)).join('\n');
  child.stdin.write(`${frames}\n`);

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`tools/call ${toolName} 超时。stderr: ${stderr.slice(0, 400)}`));
    }, 15_000);
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.stdout.on('data', () => {
      for (const line of stdout.split('\n')) {
        if (!line.trim()) continue;
        let message;
        try {
          message = JSON.parse(line);
        } catch {
          continue;
        }
        if (message.id !== 2) continue;
        clearTimeout(timer);
        child.kill();
        const result = message.result ?? {};
        resolve({
          isError: result.isError === true,
          text: (result.content ?? []).map((item) => item.text ?? '').join(''),
        });
        return;
      }
    });
  });
}

/** 断言子进程以 exit 1 快速失败且 stderr 包含指定文案 */
async function expectStartupFailure(extraEnv, expectedMessage) {
  const child = spawnServer(extraEnv);
  let stderr = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk) => {
    stderr += chunk;
  });
  child.stdin.end();
  const code = await new Promise((resolve) => child.on('close', resolve));
  if (code !== 1 || !stderr.includes(expectedMessage)) {
    throw new Error(`退出断言不符: code=${code}, 期望 stderr 包含「${expectedMessage}」, 实际: ${stderr.slice(0, 400)}`);
  }
}

async function main() {
  const cases = [
    ['默认全量加载', {}, 18, ['product_list', 'bug_resolve', 'task_finish', 'user_list']],
    ['bugs 组 + task_list', { ZENTAO_TOOLS: 'bugs,task_list' }, 5, ['bug_list', 'bug_resolve', 'task_list']],
    ['精确单工具', { ZENTAO_TOOLS: 'product_list' }, 1, ['product_list']],
  ];
  for (const [label, extraEnv, expectedCount, mustInclude] of cases) {
    const names = await fetchToolNames(extraEnv);
    if (names.length !== expectedCount) {
      throw new Error(`${label}: 期望 ${expectedCount} 个工具，实际 ${names.length}: ${names.join(', ')}`);
    }
    for (const required of mustInclude) {
      if (!names.includes(required)) throw new Error(`${label}: 缺少工具 ${required}`);
    }
    console.log(`${PREFIX} ✓ ${label} → ${names.length} 个工具`);
  }
  await expectStartupFailure({ ZENTAO_TOOLS: 'not-a-group' }, '没有任何启用的工具');
  console.log(`${PREFIX} ✓ 非法 ZENTAO_TOOLS → 启动即快速失败 (exit 1)`);

  // zod 入参校验：product_detail 缺必填 productId → SDK 校验层直接返回 isError
  const invalidArgs = await callTool('product_detail', {});
  if (!invalidArgs.isError) throw new Error(`缺失必填参数应返回 isError，实际: ${JSON.stringify(invalidArgs)}`);
  console.log(`${PREFIX} ✓ zod 入参校验 → 缺必填参数被 SDK 拦截 (isError)`);

  // 工具执行链路：参数合法但禅道地址 DNS 不可达 → 工具异常转 isError 结果
  const execError = await callTool('product_list', {});
  if (!execError.isError) throw new Error(`执行异常应返回 isError，实际: ${JSON.stringify(execError)}`);
  console.log(`${PREFIX} ✓ 工具执行链路 → 网络失败转为 isError 结构化结果`);

  console.log(`${PREFIX} 全部通过`);
}

main().catch((error) => {
  console.error(`${PREFIX} 失败: ${error.message}`);
  process.exit(1);
});
