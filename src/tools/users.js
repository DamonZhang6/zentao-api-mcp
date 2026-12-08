// 用户(User)相关工具：列表
import { z } from 'zod';
import { listPath, request } from '../client.js';
import { PAGE_SIZE } from '../config.js';

export const tools = [
  {
    name: 'user_list',
    description: '分页获取禅道用户列表；创建/分派 Bug、任务时用于确定 assignedTo 账号',
    shape: {
      page: z.coerce.number().int().positive().optional().describe('页码，默认1'),
      limit: z.coerce.number().int().positive().optional().describe(`单页条数，默认${PAGE_SIZE}，最大100`),
    },
  },
];

export const handlers = {
  user_list: (args) => request(listPath('/users', args)),
};
