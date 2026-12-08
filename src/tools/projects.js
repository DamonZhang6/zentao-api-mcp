// 项目(Project)相关工具：列表 / 详情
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
    name: 'project_list',
    description: '分页获取项目列表，返回项目ID、名称、状态',
    shape: PAGE_PROPS,
  },
  {
    name: 'project_detail',
    description: '按项目ID获取项目详情（周期、产品关联、状态）',
    shape: { projectId: z.coerce.number().int().positive().describe('项目ID') },
  },
];

export const handlers = {
  project_list: (args) => request(listPath('/projects', args)),
  project_detail: (args) => request(`/projects/${args.projectId}`),
};
