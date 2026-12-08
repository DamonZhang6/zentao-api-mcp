// 产品相关工具：列表 / 详情
import { z } from 'zod';
import { listPath, request } from '../client.js';
import { PAGE_SIZE } from '../config.js';

/** 分页参数（对外统一 page/limit，client 内部映射为 pageID/recPerPage） */
const PAGE_PROPS = {
  page: z.coerce.number().int().positive().optional().describe('页码，默认1'),
  limit: z.coerce.number().int().positive().optional().describe(`单页条数，默认${PAGE_SIZE}，最大100`),
};

export const tools = [
  {
    name: 'product_list',
    description: '获取禅道产品列表（分页），返回产品ID、名称、类型、状态',
    shape: PAGE_PROPS,
  },
  {
    name: 'product_detail',
    description: '按产品ID获取产品详情（描述、负责人、状态等）',
    shape: { productId: z.coerce.number().int().positive().describe('产品ID') },
  },
];

export const handlers = {
  product_list: (args) => request(listPath('/products', args)),
  product_detail: (args) => request(`/products/${args.productId}`),
};
