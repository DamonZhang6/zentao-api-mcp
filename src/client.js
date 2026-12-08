// 禅道 v1 HTTP 客户端：自动登录、Token 缓存、401 自动重登、超时与错误归一化
import { ACCOUNT, BASE_URL, LOG_PREFIX, PAGE_SIZE, PASSWORD, TIMEOUT_MS, TOKEN_TTL_MS } from './config.js';

let cachedToken = '';
let tokenTime = 0;

/** 使缓存的 Token 失效，下次请求将重新登录 */
function invalidateToken() {
  cachedToken = '';
  tokenTime = 0;
}

/** 账号密码换取 v1 Token，响应非 200 或缺少 token 字段时抛错 */
async function login() {
  const res = await fetch(`${BASE_URL}/api.php/v1/tokens`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ account: ACCOUNT, password: PASSWORD }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await res.json().catch(() => null); // 网关返回非 JSON（如 HTML 登录页）时视为 null
  if (!res.ok || !data || !data.token) {
    throw new Error(`禅道登录失败(HTTP ${res.status}): ${JSON.stringify(data ?? {})}`);
  }
  return data.token;
}

/** 获取有效 Token：缓存期内直接复用，过期后重新登录 */
async function getToken() {
  if (cachedToken && Date.now() - tokenTime < TOKEN_TTL_MS) return cachedToken;
  cachedToken = await login();
  tokenTime = Date.now();
  return cachedToken;
}

/** 解析响应体并归一化错误：非 2xx 抛出含状态码、提示与响应摘要的异常 */
async function parseBody(res) {
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null; // 响应体非 JSON（如网关错误页），保底 null 让错误信息带上状态码
  }
  if (!res.ok) {
    const detail = data == null ? res.statusText || '无响应体' : JSON.stringify(data).slice(0, 500);
    const hint = res.status === 401 ? '，请检查 ZENTAO_ACCOUNT/ZENTAO_PASSWORD 或产品权限' : '';
    const error = new Error(`禅道 API HTTP ${res.status}${hint}: ${detail}`);
    error.status = res.status;
    throw error;
  }
  return data;
}

/** 携带 Token 的原始请求 */
async function rawRequest(path, options) {
  const token = await getToken();
  return fetch(`${BASE_URL}/api.php/v1${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', Token: token, ...(options.headers ?? {}) },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/**
 * 通用 v1 请求：Token 失效(401)时自动重登一次再重试。
 * @param {string} path 形如 /bugs/1 的资源路径
 * @param {object} [options] fetch 选项
 */
export async function request(path, options = {}) {
  let res = await rawRequest(path, options);
  if (res.status === 401) {
    invalidateToken();
    console.error(`${LOG_PREFIX} Token 已失效，正在重新登录后重试`);
    res = await rawRequest(path, options);
  }
  return parseBody(res);
}

/** POST 快捷方式（JSON 序列化） */
export const post = (path, body) => request(path, { method: 'POST', body: JSON.stringify(body ?? {}) });

/** PUT 快捷方式（新版禅道的 resolve/finish 等写操作用 PUT） */
export const put = (path, body) => request(path, { method: 'PUT', body: JSON.stringify(body ?? {}) });

/**
 * 主备端点适配：先用主路径请求，当返回 404/405（路由/方法在当前禅道版本不存在）时
 * 自动换备用写法重试一次，覆盖新旧版本禅道的路由差异。
 * @param {() => Promise<any>} primary 主请求（旧版嵌套路由 / PUT）
 * @param {() => Promise<any>} fallback 备用请求（新版扁平路由 / POST）
 */
export async function requestWithFallback(primary, fallback) {
  try {
    return await primary();
  } catch (err) {
    if (err && (err.status === 404 || err.status === 405)) {
      console.error(`${LOG_PREFIX} 主端点不可用(HTTP ${err.status})，改用备用端点重试`);
      return fallback();
    }
    throw err;
  }
}

/** 去除值为 null/undefined 的字段，避免把可选参数序列化成 null 干坏禅道必填校验 */
export function stripUndefined(input) {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined && value !== null));
}

/** 拼接查询参数，跳过空值 */
function withQuery(path, params) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) qs.set(key, String(value));
  }
  const query = qs.toString();
  return query ? `${path}?${query}` : path;
}

/** 正整数解析：非法回退默认值 */
function toPositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * 生成列表资源的分页路径。对外参数为 page/limit，内部映射为禅道
 * 实际使用的 pageID / recPerPage 查询参数（recPerPage 上限 100）。
 * @param {string} path 列表资源路径
 * @param {{page?: number, limit?: number}} [args] 分页参数
 */
export function listPath(path, args = {}) {
  return withQuery(path, {
    pageID: toPositiveInt(args.page, 1),
    recPerPage: Math.min(toPositiveInt(args.limit, PAGE_SIZE), 100),
  });
}
