/**
 * src/services/exam.service.js
 */
const prisma                     = require('../lib/prisma');
const { getPaginationParams }    = require('./task.service');

// Derive days until exam
const computeDays = (dateStr) => {
  const target = new Date(dateStr);
  const today  = new Date(); today.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((target - today) / 86_400_000));
};

const computeUrgency = (days) => (days <= 3 ? 'urgent' : days <= 10 ? 'medium' : 'low');

const decorateExam = (exam) => ({
  ...exam,
  days:    computeDays(exam.date),
  urgency: computeUrgency(computeDays(exam.date)),
});

const listExams = async (userId, query) => {
  const { page, limit, skip } = getPaginationParams(query);
  const [exams, total] = await prisma.$transaction([
    prisma.exam.findMany({ where: { userId }, skip, take: limit, orderBy: { date: 'asc' } }),
    prisma.exam.count({ where: { userId } }),
  ]);
  return { exams: exams.map(decorateExam), page, limit, total };
};

const createExam = async (userId, data) => {
  if (data.done > data.chapters) {
    const err = new Error('done chapters cannot exceed total chapters');
    err.statusCode = 400; throw err;
  }
  const exam = await prisma.exam.create({
    data: { ...data, userId, date: new Date(data.date) },
  });
  return decorateExam(exam);
};

const getExam = async (userId, id) => {
  const exam = await prisma.exam.findFirst({ where: { id, userId } });
  if (!exam) { const err = new Error('Exam not found'); err.statusCode = 404; throw err; }
  return decorateExam(exam);
};

const updateExam = async (userId, id, data) => {
  const current = await getExam(userId, id);
  const chapters = data.chapters ?? current.chapters;
  const done     = data.done     ?? current.done;
  if (done > chapters) {
    const err = new Error('done chapters cannot exceed total chapters');
    err.statusCode = 400; throw err;
  }
  const exam = await prisma.exam.update({
    where: { id },
    data:  { ...data, date: data.date ? new Date(data.date) : undefined },
  });
  return decorateExam(exam);
};

const deleteExam = async (userId, id) => {
  await getExam(userId, id);
  await prisma.exam.delete({ where: { id } });
};

module.exports = { listExams, createExam, getExam, updateExam, deleteExam };
