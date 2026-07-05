/**
 * src/services/alert.service.js
 */
const prisma                  = require('../lib/prisma');
const { getPaginationParams } = require('./task.service');

const listAlerts = async (userId, query) => {
  const { page, limit, skip } = getPaginationParams(query);
  const [alerts, total] = await prisma.$transaction([
    prisma.alert.findMany({ where: { userId }, skip, take: limit, orderBy: { createdAt: 'desc' } }),
    prisma.alert.count({ where: { userId } }),
  ]);
  return { alerts, page, limit, total };
};

const dismissAlert = async (userId, alertId) => {
  const alert = await prisma.alert.findFirst({ where: { id: alertId, userId } });
  if (!alert) { const err = new Error('Alert not found'); err.statusCode = 404; throw err; }
  await prisma.alert.delete({ where: { id: alertId } });
};

// Server-side: generate alerts based on exam schedule
const generateExamAlerts = async (userId) => {
  const exams = await prisma.exam.findMany({ where: { userId } });
  const today = new Date(); today.setHours(0, 0, 0, 0);

  for (const exam of exams) {
    const days = Math.max(0, Math.round((new Date(exam.date) - today) / 86_400_000));
    if (days <= 3) {
      const exists = await prisma.alert.findFirst({
        where: { userId, subject: exam.subject, issue: { contains: 'days' } },
      });
      if (!exists) {
        await prisma.alert.create({
          data: {
            userId,
            subject: exam.subject,
            issue:   `Exam in ${days} day${days !== 1 ? 's' : ''}`,
            icon:    exam.icon || '⚠️',
            color:   'var(--red)',
            action:  'View Exam',
          },
        });
      }
    }
  }
};

module.exports = { listAlerts, dismissAlert, generateExamAlerts };
