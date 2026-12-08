// 需求(Story)相关工具：列表 / 详情 / 创建
import { z } from 'zod';
import { listPath, post, request, requestWithFallback, stripUndefined } from '../client.js';
import { PAGE_SIZE } from '../config.js';

/** 分页参数（对外统一 page/limit，client 内部映射为 pageID/recPerPage） */
const PAGE_PROPS = {
  page: z.coerce.number().int().positive().optional().describe('页码，默认1'),
  limit: z.coerce.number().int().positive().optional().describe(`单页条数，默认${PAGE_SIZE}，最大100`),
};

export const tools = [
  {
    name: 'story_list',
    description: '按产品分页获取需求列表，返回需求ID、标题、优先级、阶段、状态',
    shape: {
      productId: z.coerce.number().int().positive().describe('产品ID'),
      ...PAGE_PROPS,
    },
  },
  {
    name: 'story_detail',
    description: '按需求ID获取需求详情（描述、验收标准、状态流转）',
    shape: { storyId: z.coerce.number().int().positive().describe('需求ID') },
  },
  {
    name: 'story_create',
    description: '在指定产品下创建需求',
    shape: {
      productId: z.coerce.number().int().positive().describe('产品ID'),
      title: z.string().describe('需求标题'),
      spec: z.string().optional().describe('需求描述（HTML），缺省时用标题兜底'),
      verify: z.string().optional().describe('验收标准（HTML）'),
      pri: z.coerce.number().optional().describe('优先级 1-4，默认3'),
      estimate: z.coerce.number().optional().describe('预计工时'),
      type: z.enum(['story', 'requirement']).optional().describe('类型，story(软件)|requirement(需求)，默认story'),
    },
  },
];

export const handlers = {
  story_list: (args) => request(listPath(`/products/${args.productId}/stories`, args)),
  story_detail: (args) => request(`/stories/${args.storyId}`),
  story_create: (args) => {
    const payload = stripUndefined({
      title: args.title,
      spec: args.spec ?? args.title,
      verify: args.verify,
      pri: args.pri ?? 3,
      estimate: args.estimate,
      type: args.type ?? 'story', // 仅旧版识别；新版返回时会被自动忽略
    });
    // 新版禅道改为扁平路由 POST /stories(必填 productID)，旧版为嵌套路由，主备双写法
    return requestWithFallback(
      () => post(`/products/${args.productId}/stories`, payload),
      () => post('/stories', { ...payload, productID: args.productId }),
    );
  },
};
