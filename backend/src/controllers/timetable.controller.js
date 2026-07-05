/**
 * timetable.controller.js
 */
const { prisma }          = require('../lib/prisma');
const timetableService    = require('../services/timetableService');

const ok  = (res, data)           => res.json({ success: true, data });
const err = (res, msg, code = 400) => res.status(code).json({ success: false, message: msg });

exports.generate = async (req, res) => {
  try {
    const result = timetableService.generate(req.body);
    ok(res, result);
  } catch (e) {
    err(res, e.message);
  }
};

exports.get = async (req, res) => {
  try {
    const tt = await prisma.generatedTimetable.findUnique({ where: { userId: req.user.id } });
    ok(res, tt || null);
  } catch (e) {
    err(res, e.message, 500);
  }
};

exports.save = async (req, res) => {
  const { grid, params } = req.body;
  if (!grid) return err(res, 'grid is required');
  try {
    const tt = await prisma.generatedTimetable.upsert({
      where:  { userId: req.user.id },
      create: { userId: req.user.id, grid, params },
      update: { grid, params, updatedAt: new Date() },
    });
    ok(res, tt);
  } catch (e) {
    err(res, e.message, 500);
  }
};
