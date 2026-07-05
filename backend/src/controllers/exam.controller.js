/**
 * src/controllers/exam.controller.js
 */
const examService                       = require('../services/exam.service');
const { successResponse, paginatedResponse } = require('../utils/response');
const asyncHandler                      = require('../utils/asyncHandler');

const list   = asyncHandler(async (req, res) => {
  const { exams, page, limit, total } = await examService.listExams(req.user.id, req.query);
  return paginatedResponse(res, { data: exams, page, limit, total });
});
const create = asyncHandler(async (req, res) => {
  const exam = await examService.createExam(req.user.id, req.body);
  return successResponse(res, { message: 'Exam created', data: exam, statusCode: 201 });
});
const get    = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await examService.getExam(req.user.id, req.params.id) });
});
const update = asyncHandler(async (req, res) => {
  return successResponse(res, { message: 'Exam updated', data: await examService.updateExam(req.user.id, req.params.id, req.body) });
});
const remove = asyncHandler(async (req, res) => {
  await examService.deleteExam(req.user.id, req.params.id);
  return successResponse(res, { message: 'Exam deleted' });
});

module.exports = { list, create, get, update, remove };
