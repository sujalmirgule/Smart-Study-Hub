/**
 * src/controllers/task.controller.js
 */
const taskService                       = require('../services/task.service');
const { successResponse, paginatedResponse } = require('../utils/response');
const asyncHandler                      = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  const { tasks, page, limit, total } = await taskService.listTasks(req.user.id, req.query);
  return paginatedResponse(res, { data: tasks, page, limit, total });
});

const create = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(req.user.id, req.body);
  return successResponse(res, { message: 'Task created successfully', data: task, statusCode: 201 });
});

const get = asyncHandler(async (req, res) => {
  const task = await taskService.getTask(req.user.id, req.params.id);
  return successResponse(res, { data: task });
});

const update = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(req.user.id, req.params.id, req.body);
  return successResponse(res, { message: 'Task updated', data: task });
});

const toggle = asyncHandler(async (req, res) => {
  const task = await taskService.toggleTask(req.user.id, req.params.id);
  return successResponse(res, { message: 'Task toggled', data: task });
});

const remove = asyncHandler(async (req, res) => {
  await taskService.deleteTask(req.user.id, req.params.id);
  return successResponse(res, { message: 'Task deleted' });
});

module.exports = { list, create, get, update, toggle, remove };
