/**
 * src/services/notification.service.js
 */
const prisma = require('../lib/prisma');

const listNotifications = async (userId, query = {}) => {
  const where = { userId };
  if (query.unread === 'true') where.isRead = false;

  const notifications = await prisma.notification.findMany({
    where,
    orderBy: [{ isRead: 'asc' }, { createdAt: 'desc' }],
    take: 50,
  });

  const unreadCount = await prisma.notification.count({ where: { userId, isRead: false } });

  return { notifications, unreadCount };
};

const createNotification = async (userId, { type, title, message, meta = null }) => {
  return prisma.notification.create({
    data: { userId, type, title, message, meta },
  });
};

const markRead = async (userId, id) => {
  const n = await prisma.notification.findFirst({ where: { id, userId } });
  if (!n) { const err = new Error('Notification not found'); err.statusCode = 404; throw err; }
  return prisma.notification.update({ where: { id }, data: { isRead: true } });
};

const markAllRead = async (userId) => {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data:  { isRead: true },
  });
  return { updated: result.count };
};

const deleteNotification = async (userId, id) => {
  const n = await prisma.notification.findFirst({ where: { id, userId } });
  if (!n) { const err = new Error('Notification not found'); err.statusCode = 404; throw err; }
  await prisma.notification.delete({ where: { id } });
};

/**
 * Generate upcoming-exam reminders (called by cron job or on demand).
 */
const generateExamReminders = async (userId) => {
  const today    = new Date(); today.setHours(0, 0, 0, 0);
  const in3Days  = new Date(today); in3Days.setDate(today.getDate() + 3);
  const in7Days  = new Date(today); in7Days.setDate(today.getDate() + 7);

  const upcomingExams = await prisma.exam.findMany({
    where: { userId, date: { gte: today, lte: in7Days } },
  });

  for (const exam of upcomingExams) {
    const daysLeft = Math.round((new Date(exam.date) - today) / 86_400_000);
    const type     = daysLeft <= 1 ? 'exam_urgent' : 'exam_reminder';
    const title    = daysLeft <= 1 ? `📛 ${exam.subject} exam TOMORROW!` : `📅 ${exam.subject} exam in ${daysLeft} days`;
    const message  = `Prep progress: ${exam.prep}%. ${exam.prep < 50 ? 'You need to study more!' : 'Keep it up!'}`;

    // Avoid duplicate notifications for same exam on same day
    const existing = await prisma.notification.findFirst({
      where: {
        userId,
        type,
        meta:    { path: ['examId'], equals: exam.id },
        createdAt: { gte: today },
      },
    });

    if (!existing) {
      await createNotification(userId, { type, title, message, meta: { examId: exam.id } });
    }
  }
};

module.exports = {
  listNotifications,
  createNotification,
  markRead,
  markAllRead,
  deleteNotification,
  generateExamReminders,
};
