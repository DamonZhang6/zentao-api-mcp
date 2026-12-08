// 任务(Task)相关工具：列表 / 详情 / 创建 / 完成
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
    name: 'task_list',
    description: '按执行分页获取任务列表，返回任务ID、名称、状态、负责人、剩余工时',
    shape: {
      executionId: z.coerce.number().int().positive().describe('执行ID'),
      ...PAGE_PROPS,
    },
  },
  {
    name: 'task_detail',
    description: '按任务ID获取任务详情（描述、指派、进度、工时记录）',
    shape: { taskId: z.coerce.number().int().positive().describe('任务ID') },
  },
  {
    name: 'task_create',
    description: '在指定执行下创建任务',
    shape: {
      executionId: z.coerce.number().int().positive().describe('执行ID'),
      title: z.string().describe('任务标题'),
      pri: z.coerce.number().optional().describe('优先级 1-4，默认3'),
      type: z.enum(['devel', 'test', 'design', 'research']).optional().describe('类型，默认 devel'),
      desc: z.string().optional().describe('任务描述（HTML）'),
      assignedTo: z.string().optional().describe('指派给（用户账号，可用 user_list 查询）'),
      estimate: z.coerce.number().optional().describe('预计工时（小时）'),
    },
  },
  {
    name: 'task_finish',
    description: '完成任务：记录本次消耗工时（小时），可同时调整剩余工时',
    shape: {
      taskId: z.coerce.number().int().positive().describe('任务ID'),
      consumed: z.coerce.number().describe('本次消耗工时（小时）'),
      left: z.coerce.number().optional().describe('完成后剩余工时（小时）'),
      comment: z.string().optional().describe('完成备注'),
    },
  },
];

/** 格式化 'YYYY-MM-DD HH:mm:ss'（finish 接口必填时间字段） */
function localTimestamp() {
  const pad = (num) => String(num).padStart(2, '0');
  const date = new Date();
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    ` ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export const handlers = {
  task_list: (args) => request(listPath(`/executions/${args.executionId}/tasks`, args)),
  task_detail: (args) => request(`/tasks/${args.taskId}`),
  task_create: (args) => {
    const payload = stripUndefined({
      name: args.title, // 禅道任务实体字段名为 name，对应工具入参 title
      pri: args.pri ?? 3,
      type: args.type ?? 'devel',
      desc: args.desc,
      assignedTo: args.assignedTo,
      estimate: args.estimate,
    });
    // 新版禅道改为扁平路由 POST /tasks(必填 executionID)，旧版为嵌套路由，主备双写法
    return requestWithFallback(
      () => post(`/executions/${args.executionId}/tasks`, payload),
      () => post('/tasks', { ...payload, executionID: args.executionId }),
    );
  },
  task_finish: (args) => {
    const now = localTimestamp();
    const payload = stripUndefined({
      currentConsumed: args.consumed, // 22.x 必填字段；旧版同样支持
      left: args.left,
      comment: args.comment,
      realStarted: now, // 新版必填，旧版自动补填无害
      finishedDate: now,
    });
    // 新版用 PUT /tasks/{id}/finish，旧版 HTTP 方法为 POST，主备双写法
    return requestWithFallback(
      () => put(`/tasks/${args.taskId}/finish`, payload),
      () => post(`/tasks/${args.taskId}/finish`, payload),
    );
  },
};
