/**
 * src/services/analytics.service.js
 * All analytics computed from DB state.
 */
const prisma = require('../lib/prisma');

const getWeekly = async (userId) => {
  const now   = new Date();
  const start = new Date(now); start.setDate(now.getDate() - 6); start.setHours(0, 0, 0, 0);

  const sessions = await prisma.focusSession.findMany({
    where:  { userId, date: { gte: start } },
    select: { mins: true, date: true },
  });

  // Build 7-day array
  const result = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now); d.setDate(now.getDate() - i); d.setHours(0, 0, 0, 0);
    const dayLabel = d.toLocaleDateString('en-US', { weekday: 'short' });
    const totalMins = sessions
      .filter((s) => new Date(s.date).toDateString() === d.toDateString())
      .reduce((a, s) => a + s.mins, 0);
    result.push({ day: dayLabel, date: d.toISOString().slice(0, 10), minutes: totalMins, hours: +(totalMins / 60).toFixed(1) });
  }
  return result;
};

const getSubjects = async (userId) => {
  const sessions = await prisma.focusSession.findMany({
    where:  { userId },
    select: { subject: true, mins: true },
  });
  const map = {};
  sessions.forEach(({ subject, mins }) => {
    map[subject] = (map[subject] || 0) + mins;
  });
  return Object.entries(map)
    .map(([subject, minutes]) => ({ subject, minutes, hours: +(minutes / 60).toFixed(1) }))
    .sort((a, b) => b.minutes - a.minutes);
};

const getStreak = async (userId) => {
  const sessions = await prisma.focusSession.findMany({
    where:   { userId },
    select:  { date: true },
    orderBy: { date: 'desc' },
    distinct: ['date'],
  });

  if (!sessions.length) return { current: 0, longest: 0 };

  const dates = sessions.map((s) => new Date(s.date).toDateString());
  let current = 0, longest = 0, streak = 1;
  const today = new Date().toDateString();

  for (let i = 0; i < dates.length; i++) {
    if (i === 0) {
      if (dates[0] === today) streak = 1;
      else { streak = 0; }
    } else {
      const prev = new Date(dates[i - 1]);
      const curr = new Date(dates[i]);
      const diff = Math.round((prev - curr) / 86_400_000);
      if (diff === 1) streak++;
      else if (i === 1) streak = 0; // didn't study yesterday
    }
    if (i === 0 || i === 1) current = streak;
    longest = Math.max(longest, streak);
  }

  return { current, longest };
};

const getHeatmap = async (userId) => {
  const start = new Date(); start.setDate(start.getDate() - 89); start.setHours(0, 0, 0, 0);
  const sessions = await prisma.focusSession.findMany({
    where:  { userId, date: { gte: start } },
    select: { date: true, mins: true },
  });

  const map = {};
  sessions.forEach(({ date, mins }) => {
    const key = new Date(date).toISOString().slice(0, 10);
    map[key] = (map[key] || 0) + mins;
  });
  return Object.entries(map).map(([date, minutes]) => ({ date, minutes }));
};

const getCompletionRate = async (userId) => {
  const [all, done] = await prisma.$transaction([
    prisma.task.count({ where: { userId } }),
    prisma.task.count({ where: { userId, done: true } }),
  ]);
  return {
    total:          all,
    completed:      done,
    pending:        all - done,
    completionRate: all > 0 ? +((done / all) * 100).toFixed(1) : 0,
  };
};

module.exports = { getWeekly, getSubjects, getStreak, getHeatmap, getCompletionRate };
