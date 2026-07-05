/**
 * revision.controller.js
 * Generate revision plans from upcoming exams; persist plans in DB.
 */
const prisma          = require('../lib/prisma');
const revisionService = require('../services/revisionService');
const asyncHandler    = require('../utils/asyncHandler');
const { successResponse } = require('../utils/response');

// POST /api/revision/generate
exports.generate = asyncHandler(async (req, res) => {
  const result = revisionService.generate(req.body);
  return successResponse(res, { data: result });
});

// POST /api/revision/plans — save a generated plan
exports.savePlan = asyncHandler(async (req, res) => {
  const { title, plan, examId } = req.body;
  if (!title || !plan) {
    return res.status(400).json({ success: false, message: 'title and plan are required' });
  }
  const saved = await prisma.revisionPlan.create({
    data: { userId: req.user.id, title, plan, examId: examId || null },
  });
  return successResponse(res, { message: 'Plan saved', data: saved, statusCode: 201 });
});

// GET /api/revision/plans
exports.list = asyncHandler(async (req, res) => {
  const plans = await prisma.revisionPlan.findMany({
    where:   { userId: req.user.id },
    orderBy: { createdAt: 'desc' },
  });
  return successResponse(res, { data: plans });
});

// PUT /api/revision/plans/:id
exports.update = asyncHandler(async (req, res) => {
  const existing = await prisma.revisionPlan.findFirst({ where: { id: req.params.id, userId: req.user.id } });
  if (!existing) return res.status(404).json({ success: false, message: 'Plan not found' });
  const updated = await prisma.revisionPlan.update({ where: { id: req.params.id }, data: req.body });
  return successResponse(res, { message: 'Plan updated', data: updated });
});

// DELETE /api/revision/plans/:id
exports.remove = asyncHandler(async (req, res) => {
  await prisma.revisionPlan.deleteMany({ where: { id: req.params.id, userId: req.user.id } });
  return successResponse(res, { message: 'Plan deleted', data: { id: req.params.id } });
});
