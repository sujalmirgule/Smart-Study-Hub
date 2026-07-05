/**
 * src/services/focusSession.service.js
 * Accurate focus session tracking — backend is the source of truth for duration.
 */
const prisma                  = require('../lib/prisma');
const { getPaginationParams } = require('./task.service');

const MAX_DAILY_MINUTES = 1440; // 24 hours hard cap

// ─── Session list / history ─────────────────────────────────────────────────

const listSessions = async (userId, query) => {
  const { page, limit, skip } = getPaginationParams(query);
  const where = { userId };
  if (query.date) where.date = new Date(query.date);

  const [sessions, total] = await prisma.$transaction([
    prisma.focusSession.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' } }),
    prisma.focusSession.count({ where }),
  ]);
  return { sessions, page, limit, total };
};

// ─── Start a new session ────────────────────────────────────────────────────

const startSession = async (userId, data) => {
  const today    = getTodayDate();
  const todayMins = await getTodayTotal(userId, today);

  if (todayMins >= MAX_DAILY_MINUTES) {
    const err = new Error('Daily focus limit (24h) already reached'); err.statusCode = 400; throw err;
  }

  return prisma.focusSession.create({
    data: {
      userId,
      subject:        data.subject || 'General',
      mode:           (data.mode || 'custom').toLowerCase().replace(' ', '_'),
      plannedMinutes: data.plannedMinutes || null,
      startedAt:      new Date(),
      date:           today,
      mins:           0, // will be computed on stop
    },
  });
};

// ─── Stop session — compute actual elapsed time ──────────────────────────────

const stopSession = async (userId, sessionId, { pausedSeconds = 0, distracted = false, distractionCount = 0 } = {}) => {
  const session = await prisma.focusSession.findFirst({ where: { id: sessionId, userId } });
  if (!session) { const err = new Error('Session not found'); err.statusCode = 404; throw err; }
  if (session.endedAt) { const err = new Error('Session already stopped'); err.statusCode = 409; throw err; }

  const endedAt       = new Date();
  const totalSeconds  = Math.max(0, (endedAt - session.startedAt) / 1000);
  const activeSeconds = Math.max(0, totalSeconds - pausedSeconds);
  let   actualMins    = Math.floor(activeSeconds / 60);

  // Enforce 24-hour daily cap
  const today       = getTodayDate();
  const todayMins   = await getTodayTotal(userId, today, sessionId);
  const remaining   = MAX_DAILY_MINUTES - todayMins;
  actualMins        = Math.min(actualMins, remaining);

  // Discard sessions shorter than 1 minute
  if (actualMins < 1) {
    await prisma.focusSession.delete({ where: { id: sessionId } });
    return { discarded: true, reason: 'Session too short (< 1 minute)', actualMins: 0 };
  }

  const completed = session.plannedMinutes
    ? actualMins >= session.plannedMinutes
    : false;

  return prisma.focusSession.update({
    where: { id: sessionId },
    data: {
      endedAt,
      pausedSeconds,
      mins:           actualMins,
      completed,
      manuallyStopped: !completed,
      distracted,
      distractionCount,
    },
  });
};

// ─── Complete session (called when timer naturally ends) ─────────────────────

const completeSession = async (userId, sessionId) => {
  return stopSession(userId, sessionId, {});
};

// ─── Stats ───────────────────────────────────────────────────────────────────

const getStats = async (userId) => {
  const today     = new Date(); today.setHours(0, 0, 0, 0);
  const todayEnd  = new Date(); todayEnd.setHours(23, 59, 59, 999);
  const weekStart = new Date(today); weekStart.setDate(today.getDate() - today.getDay());

  const [todaySessions, weekSessions, allTime] = await prisma.$transaction([
    prisma.focusSession.findMany({ where: { userId, date: { gte: today, lte: todayEnd }, endedAt: { not: null } } }),
    prisma.focusSession.findMany({ where: { userId, date: { gte: weekStart },            endedAt: { not: null } } }),
    prisma.focusSession.aggregate({ where: { userId, endedAt: { not: null } }, _sum: { mins: true }, _count: true }),
  ]);

  const todayMins = todaySessions.reduce((a, s) => a + s.mins, 0);
  const weekMins  = weekSessions.reduce((a, s) => a + s.mins, 0);

  return {
    todayMinutes:    todayMins,
    todaySessions:   todaySessions.length,
    todayFormatted:  formatMins(todayMins),
    weekMinutes:     weekMins,
    weekSessions:    weekSessions.length,
    weekFormatted:   formatMins(weekMins),
    allTimeMins:     allTime._sum.mins || 0,
    allTimeSessions: allTime._count,
  };
};

const getWeeklyBreakdown = async (userId) => {
  const now   = new Date();
  const start = new Date(now); start.setDate(now.getDate() - 6); start.setHours(0, 0, 0, 0);

  const sessions = await prisma.focusSession.findMany({
    where:  { userId, date: { gte: start }, endedAt: { not: null } },
    select: { mins: true, date: true },
  });

  const result = [];
  for (let i = 6; i >= 0; i--) {
    const d        = new Date(now); d.setDate(now.getDate() - i); d.setHours(0, 0, 0, 0);
    const dayLabel = d.toLocaleDateString('en-US', { weekday: 'short' });
    const totalMins = sessions
      .filter((s) => new Date(s.date).toDateString() === d.toDateString())
      .reduce((a, s) => a + s.mins, 0);
    result.push({ day: dayLabel, date: d.toISOString().slice(0, 10), minutes: totalMins, hours: +(totalMins / 60).toFixed(1) });
  }
  return result;
};

const deleteSession = async (userId, id) => {
  const s = await prisma.focusSession.findFirst({ where: { id, userId } });
  if (!s) { const err = new Error('Session not found'); err.statusCode = 404; throw err; }
  await prisma.focusSession.delete({ where: { id } });
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const getTodayDate = () => {
  const d = new Date(); d.setHours(0, 0, 0, 0); return d;
};

const getTodayTotal = async (userId, today, excludeId = null) => {
  const todayEnd = new Date(today); todayEnd.setHours(23, 59, 59, 999);
  const where    = { userId, date: { gte: today, lte: todayEnd }, endedAt: { not: null } };
  if (excludeId) where.id = { not: excludeId };

  const agg = await prisma.focusSession.aggregate({ where, _sum: { mins: true } });
  return agg._sum.mins || 0;
};

const formatMins = (mins) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

// createSession kept for direct log (e.g., frontend logs completed session directly)
const createSession = async (userId, data) => {
  const today      = getTodayDate();
  const todayMins  = await getTodayTotal(userId, today);

  let mins = Math.min(parseInt(data.mins) || 0, MAX_DAILY_MINUTES - todayMins);
  if (mins < 1) { const err = new Error('Logged duration must be at least 1 minute'); err.statusCode = 400; throw err; }

  return prisma.focusSession.create({
    data: {
      ...data,
      userId,
      mins,
      date:      today,
      startedAt: data.startedAt ? new Date(data.startedAt) : new Date(Date.now() - mins * 60000),
      endedAt:   new Date(),
      completed: true,
    },
  });
};

module.exports = {
  listSessions,
  startSession,
  stopSession,
  completeSession,
  createSession,
  getStats,
  getWeeklyBreakdown,
  deleteSession,
};
