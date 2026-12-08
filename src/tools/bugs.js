// 缺陷(Bug)相关工具：列表 / 详情 / 创建 / 解决
import { z } from 'zod';
import { listPath, post, put, request, requestWithFallback, stripUndefined } from '../client.js';
import { PAGE_SIZE } from '../config.js';

/** 分页参数（对外统一 page/limit，client 内部映射为 pageID/recPerPage） */
const PAGE_PROPS = {
  page: z.coerce.number().int().positive().optional().describe('页码，默认1'),
  limit: z.coerce.number().int().positive().optional().describe(`单页条数，默认${PAGE_SIZE}，最大100`),
};

export const tools = [
  {
    name: 'bug_list',
    description: '按产品分页获取 Bug 列表，返回 Bug ID、标题、严重程度、状态、指派给',
    shape: {
      productId: z.coerce.number().int().positive().describe('产品ID'),
      ...PAGE_PROPS,
    },
  },
  {
    name: 'bug_detail',
    description: '按 Bug ID 获取详细描述和重现步骤',
    shape: { bugId: z.coerce.number().int().positive().describe('Bug ID') },
  },
  {
    name: 'bug_create',
    description: '在指定产品下创建新 Bug',
    shape: {
      productId: z.coerce.number().int().positive().describe('产品ID'),
      title: z.string().describe('Bug标题'),
      steps: z.string().optional().describe('重现步骤（支持HTML）'),
      severity: z.coerce.number().optional().describe('严重程度 1-4，默认3'),
      pri: z.coerce.number().optional().describe('优先级 1-4，默认3'),
      type: z.string().optional().describe("缺陷类型，默认 'codeerror'"),
      assignedTo: z.string().optional().describe('指派给（用户账号，可用 user_list 查询）'),
      openedBuild: z.string().optional().describe('发现的版本，缺省 trunk'),
    },
  },
  {
    name: 'bug_resolve',
    description: '解决指定 Bug，resolution 取值见参数枚举',
    shape: {
      bugId: z.coerce.number().int().positive().describe('Bug ID'),
      resolution: z
        .enum(['fixed', 'notrepro', 'bydesign', 'duplicate', 'external', 'postponed', 'willnotfix', 'tostory'])
        .optional()
        .describe('解决方式，默认 fixed'),
      resolvedBuild: z.string().optional().describe('解决版本号，主干为 trunk'),
      comment: z.string().optional().describe('解决备注'),
    },
  },
];

export const handlers = {
  bug_list: (args) => request(listPath(`/products/${args.productId}/bugs`, args)),
  bug_detail: (args) => request(`/bugs/${args.bugId}`),
  bug_create: (args) => {
    const payload = stripUndefined({
      title: args.title,
      steps: args.steps ?? '',
      severity: args.severity ?? 3,
      pri: args.pri ?? 3,
      type: args.type ?? 'codeerror',
      assignedTo: args.assignedTo,
      openedBuild: args.openedBuild ?? 'trunk', // 新旧版本均必填，缺省主干
    });
    // 新版禅道改为扁平路由 POST /bugs(必填 productID)，旧版为嵌套路由，主备双写法
    return requestWithFallback(
      () => post(`/products/${args.productId}/bugs`, payload),
      () => post('/bugs', { ...payload, productID: args.productId }),
    );
  },
  bug_resolve: (args) => {
    const payload = stripUndefined({
      resolution: args.resolution ?? 'fixed',
      resolvedBuild: args.resolvedBuild,
      comment: args.comment,
    });
    // 新版用 PUT /bugs/{id}/resolve，旧版 HTTP 方法为 POST，主备双写法
    return requestWithFallback(
      () => put(`/bugs/${args.bugId}/resolve`, payload),
      () => post(`/bugs/${args.bugId}/resolve`, payload),
    );
  },
};
