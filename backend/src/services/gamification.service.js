/**
 * src/services/gamification.service.js
 * XP, coins, levels, streaks, achievements, quests — all real-data driven.
 */
const prisma = require('../lib/prisma');

// ── Level thresholds ────────────────────────────────────────────────────────
const LEVELS = [
  { level: 1,  minXp: 0,    title: 'Starter',    emoji: '🌱' },
  { level: 2,  minXp: 100,  title: 'Explorer',   emoji: '🔍' },
  { level: 3,  minXp: 300,  title: 'Achiever',   emoji: '⭐' },
  { level: 4,  minXp: 600,  title: 'Scholar',    emoji: '📚' },
  { level: 5,  minXp: 1000, title: 'Expert',     emoji: '🎯' },
  { level: 6,  minXp: 1500, title: 'Master',     emoji: '🏆' },
  { level: 7,  minXp: 2200, title: 'Champion',   emoji: '⚡' },
  { level: 8,  minXp: 3000, title: 'Prodigy',    emoji: '🚀' },
  { level: 9,  minXp: 4000, title: 'Legend',     emoji: '👑' },
  { level: 10, minXp: 5500, title: 'Grandmaster',emoji: '🌟' },
];

const getLevelInfo = (xp) => {
  let current = LEVELS[0];
  let next    = LEVELS[1];
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (xp >= LEVELS[i].minXp) { current = LEVELS[i]; next = LEVELS[i + 1] || null; break; }
  }
  const pct = next
    ? Math.round(((xp - current.minXp) / (next.minXp - current.minXp)) * 100)
    : 100;
  return { current, next, pct, xp };
};

// ── XP Award rules ──────────────────────────────────────────────────────────
const XP_RULES = {
  task_complete:   30,
  task_high_prio:  10,   // bonus for high-priority task
  focus_per_min:    2,
  focus_complete:  50,
  exam_prep_80:    75,   // one-time when prep crosses 80%
  streak_day:      10,
  assignment_done: 20,
};

const COIN_RULES = {
  task_complete:   8,
  focus_complete:  15,
  assignment_done: 10,
};

/**
 * Get or create a user's stats row.
 */
const getOrCreateStats = async (userId) => {
  let stats = await prisma.userStats.findUnique({ where: { userId } });
  if (!stats) {
    stats = await prisma.userStats.create({
      data: { userId, lastActiveDate: new Date().toISOString().slice(0, 10) },
    });
  }
  return stats;
};

/**
 * Award XP + coins and update level.
 */
const awardXP = async (userId, xp, coins = 0) => {
  const stats   = await getOrCreateStats(userId);
  const newXp   = stats.totalXp + xp;
  const newCoins= stats.coins + coins;
  const { current } = getLevelInfo(newXp);

  return prisma.userStats.update({
    where: { userId },
    data:  { totalXp: newXp, coins: newCoins, level: current.level },
  });
};

/**
 * Update streak on any study activity (call after task/focus completion).
 */
const tickStreak = async (userId) => {
  const stats   = await getOrCreateStats(userId);
  const today   = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

  let { currentStreak, longestStreak, lastActiveDate } = stats;

  if (lastActiveDate === today) return stats; // already counted today

  if (lastActiveDate === yesterday) {
    currentStreak += 1;
  } else {
    currentStreak = 1; // streak broken — restart
  }

  longestStreak = Math.max(longestStreak, currentStreak);

  const updated = await prisma.userStats.update({
    where: { userId },
    data:  { currentStreak, longestStreak, lastActiveDate: today },
  });

  // Award streak XP
  await awardXP(userId, XP_RULES.streak_day, 0);

  return updated;
};

/**
 * Get full gamification summary for a user.
 */
const getSummary = async (userId) => {
  const stats        = await getOrCreateStats(userId);
  const achievements = await getAchievements(userId);
  const dailyQuests  = await getDailyQuests(userId);
  const weeklyQuests = await getWeeklyQuests(userId);
  const levelInfo    = getLevelInfo(stats.totalXp);

  return { stats, levelInfo, achievements, dailyQuests, weeklyQuests };
};

/**
 * Get achievements with earned status.
 */
const getAchievements = async (userId) => {
  const [all, earned] = await prisma.$transaction([
    prisma.achievement.findMany({ orderBy: { rarity: 'asc' } }),
    prisma.userAchievement.findMany({ where: { userId }, include: { achievement: true } }),
  ]);

  const earnedIds = new Set(earned.map((e) => e.achievementId));
  return all.map((a) => ({
    ...a,
    earned:   earnedIds.has(a.id),
    earnedAt: earned.find((e) => e.achievementId === a.id)?.earnedAt || null,
  }));
};

/**
 * Earn an achievement (idempotent).
 */
const earnAchievement = async (userId, achievementKey) => {
  const achievement = await prisma.achievement.findUnique({ where: { key: achievementKey } });
  if (!achievement) return null;

  const existing = await prisma.userAchievement.findFirst({
    where: { userId, achievementId: achievement.id },
  });
  if (existing) return existing; // already earned

  const earned = await prisma.userAchievement.create({
    data: { userId, achievementId: achievement.id },
  });

  // Award XP + coins
  if (achievement.xpReward > 0 || achievement.coinReward > 0) {
    await awardXP(userId, achievement.xpReward, achievement.coinReward);
  }

  return { ...earned, achievement };
};

// ── Quests ──────────────────────────────────────────────────────────────────

const todayKey  = () => new Date().toISOString().slice(0, 10);
const weekKey   = () => {
  const d   = new Date();
  const jan1 = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d - jan1) / 86_400_000 + jan1.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
};

const getQuestsForPeriod = async (userId, type) => {
  const period = type === 'daily' ? todayKey() : weekKey();
  const quests = await prisma.quest.findMany({ where: { type } });

  const progress = await prisma.userQuestProgress.findMany({
    where: { userId, periodKey: period, questId: { in: quests.map((q) => q.id) } },
  });

  const progressMap = Object.fromEntries(progress.map((p) => [p.questId, p]));

  return quests.map((q) => {
    const p = progressMap[q.id];
    return {
      ...q,
      current:   p?.current   || 0,
      claimed:   p?.claimed   || false,
      claimedAt: p?.claimedAt || null,
      completed: (p?.current || 0) >= q.targetValue,
    };
  });
};

const getDailyQuests  = (userId) => getQuestsForPeriod(userId, 'daily');
const getWeeklyQuests = (userId) => getQuestsForPeriod(userId, 'weekly');

/**
 * Increment quest progress (called internally when actions complete).
 */
const incrementQuest = async (userId, questKey, amount = 1) => {
  const quest = await prisma.quest.findUnique({ where: { key: questKey } });
  if (!quest) return;

  const period = quest.type === 'daily' ? todayKey() : weekKey();

  await prisma.userQuestProgress.upsert({
    where:  { userId_questId_periodKey: { userId, questId: quest.id, periodKey: period } },
    create: { userId, questId: quest.id, periodKey: period, current: Math.min(amount, quest.targetValue) },
    update: { current: { increment: amount } },
  });
};

/**
 * Claim a completed quest reward.
 */
const claimQuest = async (userId, questId) => {
  const quest  = await prisma.quest.findUnique({ where: { id: questId } });
  if (!quest) { const err = new Error('Quest not found'); err.statusCode = 404; throw err; }

  const period = quest.type === 'daily' ? todayKey() : weekKey();
  const prog   = await prisma.userQuestProgress.findUnique({
    where: { userId_questId_periodKey: { userId, questId, periodKey: period } },
  });

  if (!prog || prog.current < quest.targetValue) {
    const err = new Error('Quest not completed yet'); err.statusCode = 400; throw err;
  }
  if (prog.claimed) {
    const err = new Error('Quest already claimed'); err.statusCode = 409; throw err;
  }

  await prisma.userQuestProgress.update({
    where: { userId_questId_periodKey: { userId, questId, periodKey: period } },
    data:  { claimed: true, claimedAt: new Date() },
  });

  await awardXP(userId, quest.xpReward, quest.coinReward);
  return { xpEarned: quest.xpReward, coinsEarned: quest.coinReward };
};

module.exports = {
  getLevelInfo,
  getOrCreateStats,
  awardXP,
  tickStreak,
  getSummary,
  getAchievements,
  earnAchievement,
  getDailyQuests,
  getWeeklyQuests,
  incrementQuest,
  claimQuest,
  XP_RULES,
  COIN_RULES,
};
