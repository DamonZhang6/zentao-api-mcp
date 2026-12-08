// 执行(Execution/迭代)相关工具：列表 / 详情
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
    name: 'execution_list',
    description: '分页获取执行(迭代/冲刺)列表；传 projectId 时仅返回该项目下的执行',
    shape: {
      projectId: z.coerce.number().int().positive().optional().describe('项目ID（可选）'),
      ...PAGE_PROPS,
    },
  },
  {
    name: 'execution_detail',
    description: '按执行ID获取执行详情（起止时间、进度、所属项目）',
    shape: { executionId: z.coerce.number().int().positive().describe('执行ID') },
  },
];

export const handlers = {
  execution_list: (args) =>
    request(args.projectId ? listPath(`/projects/${args.projectId}/executions`, args) : listPath('/executions', args)),
  execution_detail: (args) => request(`/executions/${args.executionId}`),
};
