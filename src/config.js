// 项目统一配置入口：服务名/版本等元数据从 package.json 单一来源读取，
// 其余运行时参数全部由环境变量驱动，便于不同部署环境覆盖。
import pkg from '../package.json' with { type: 'json' };

// 服务名（与 package.json 的 name 一致）
export const SERVER_NAME = pkg.name;

// 服务版本（与 package.json 的 version 一致）
export const SERVER_VERSION = pkg.version;

// 日志/报错前缀，统一格式如 [zentao-api-mcp]
export const LOG_PREFIX = `[${pkg.name}]`;

// 必需的凭据类环境变量：缺失时启动即失败，避免运行中半途报错
export const REQUIRED_ENV = ['ZENTAO_URL', 'ZENTAO_ACCOUNT', 'ZENTAO_PASSWORD'];

// 收集缺失的必需环境变量名，供入口做快速校验
export const missingEnvKeys = () => REQUIRED_ENV.filter((key) => !process.env[key]);

// 禅道访问地址（自动去除尾部斜杠）
export const BASE_URL = (process.env.ZENTAO_URL ?? '').replace(/\/+$/, '');
export const ACCOUNT = process.env.ZENTAO_ACCOUNT ?? '';
export const PASSWORD = process.env.ZENTAO_PASSWORD ?? '';

// 单次 HTTP 请求超时（毫秒），默认 15s，下限 1s
export const TIMEOUT_MS = parseEnvInt('ZENTAO_TIMEOUT_MS', 15_000, 1_000, Number.MAX_SAFE_INTEGER);

// v1 Token 缓存时长（毫秒），默认 15 分钟，下限 5s
export const TOKEN_TTL_MS = parseEnvInt('ZENTAO_TOKEN_TTL_MS', 900_000, 5_000, Number.MAX_SAFE_INTEGER);

// 列表接口单页条数，默认 20，范围 [1, 100]
export const PAGE_SIZE = parseEnvInt('ZENTAO_PAGE_SIZE', 20, 1, 100);

// 工具启用范围：'all' 或逗号分隔的分组名/工具名（如 "bugs,task_list"，大小写不敏感）
export const TOOL_SELECTION = parseToolSelection(process.env.ZENTAO_TOOLS);

/** 解析必须为正整数的数值型环境变量，非法时告警并回退默认值，避免坏配置拖垮启动 */
function parseEnvInt(name, fallback, min, max) {
  const raw = process.env[name];
  if (!raw || raw.trim() === '') return fallback;
  const value = Number.parseInt(raw.trim(), 10);
  if (!Number.isSafeInteger(value) || value < min) {
    console.warn(`${LOG_PREFIX} 环境变量 ${name}="${raw}" 非法（需要 >=${min} 的整数），使用默认值 ${fallback}`);
    return fallback;
  }
  return Math.min(value, max);
}

/** 解析工具启用范围；空值或 'all' 视为全部启用 */
function parseToolSelection(raw) {
  const tokens = (raw ?? '')
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0 || tokens.includes('all')) return { all: true, tokens: [] };
  return { all: false, tokens };
}
