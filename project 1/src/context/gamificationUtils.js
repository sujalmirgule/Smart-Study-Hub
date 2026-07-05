/* ═══════════════════════════════════════════════════════════════════════
   Smart Study Hub — Gamification Utilities
   Pure functions only — no React, no side effects.
   All XP / coins are derived from real study data (focusSessions, tasks,
   exams, notes). Nothing is faked or inflated.
═══════════════════════════════════════════════════════════════════════ */

/* ─── Reward tables ─────────────────────────────────────────────────── */
export const XP_TABLE = {
  TASK_COMPLETE:  30,   // per completed task
  FOCUS_BASE:     50,   // flat bonus per session logged
  FOCUS_PER_MIN:   2,   // per minute of actual study time
  EXAM_PREP_80:   75,   // per exam reaching ≥80% prep
  STREAK_DAY:     10,   // per day in current study streak
};

export const COIN_TABLE = {
  TASK_COMPLETE:   8,   // derived from state (no extra storage needed)
  FOCUS_SESSION:  12,
};

/* ─── Level definitions ─────────────────────────────────────────────── */
export const LEVELS = [
  { level:  1, title: 'Starter',             minXP:     0, color: '#8b95aa', emoji: '🌱' },
  { level:  2, title: 'Focus Rookie',         minXP:   300, color: '#58c4dc', emoji: '🎯' },
  { level:  3, title: 'Consistency Builder',  minXP:   800, color: '#14d6b8', emoji: '⚡' },
  { level:  4, title: 'Study Warrior',        minXP:  1800, color: '#39ff9a', emoji: '⚔️' },
  { level:  5, title: 'Exam Slayer',          minXP:  3500, color: '#f0c84a', emoji: '🏹' },
  { level:  6, title: 'Knowledge Seeker',     minXP:  6000, color: '#ff9532', emoji: '🔭' },
  { level:  7, title: 'Academic Elite',       minXP: 10000, color: '#ff7eb3', emoji: '💎' },
  { level:  8, title: 'Study Champion',       minXP: 16000, color: '#a855f7', emoji: '👑' },
  { level:  9, title: 'Scholar Supreme',      minXP: 25000, color: '#ec4899', emoji: '🌟' },
  { level: 10, title: 'Legend',               minXP: 40000, color: '#fbbf24', emoji: '🔱' },
];

export const getLevelInfo = (totalXP) => {
  let ci = 0;
  for (let i = 0; i < LEVELS.length; i++) {
    if (totalXP >= LEVELS[i].minXP) ci = i;
  }
  const current = LEVELS[ci];
  const next    = LEVELS[ci + 1] || null;
  const inLevel = next ? totalXP - current.minXP : 0;
  const needed  = next ? next.minXP - current.minXP : 1;
  const pct     = next ? Math.min(100, Math.round((inLevel / needed) * 100)) : 100;
  return { current, next, inLevel, needed, pct };
};

/* ─── XP computation (derived, never stored) ────────────────────────── */
export const computeBaseXP = (state) => {
  let xp = 0;
  xp += (state.tasks || []).filter(t => t.done).length * XP_TABLE.TASK_COMPLETE;
  for (const s of (state.focusSessions || [])) {
    xp += XP_TABLE.FOCUS_BASE + Math.round((s.mins || 0) * XP_TABLE.FOCUS_PER_MIN);
  }
  for (const e of (state.exams || [])) {
    if ((e.prep || 0) >= 80) xp += XP_TABLE.EXAM_PREP_80;
  }
  return xp;
};

export const computeTotalXP = (state, bonusXP = 0, streak = 0) =>
  computeBaseXP(state) + streak * XP_TABLE.STREAK_DAY + bonusXP;

/* ─── Coin computation (derived, adjusted by bonus/spent) ──────────── */
export const computeBaseCoins = (state) => {
  let c = 0;
  c += (state.tasks || []).filter(t => t.done).length * COIN_TABLE.TASK_COMPLETE;
  c += (state.focusSessions || []).length * COIN_TABLE.FOCUS_SESSION;
  return c;
};

export const computeTotalCoins = (state, bonusCoins = 0, spentCoins = 0) =>
  Math.max(0, computeBaseCoins(state) + bonusCoins - spentCoins);

/* ─── Rarity config ─────────────────────────────────────────────────── */
export const RARITY = {
  common:    { label: 'Common',    color: '#8b95aa', glow: 'rgba(139,149,170,.22)' },
  uncommon:  { label: 'Uncommon',  color: '#14d6b8', glow: 'rgba(20,214,184,.22)'  },
  rare:      { label: 'Rare',      color: '#a855f7', glow: 'rgba(168,85,247,.22)'  },
  epic:      { label: 'Epic',      color: '#f0c84a', glow: 'rgba(240,200,74,.22)'  },
  legendary: { label: 'Legendary', color: '#fbbf24', glow: 'rgba(251,191,36,.30)'  },
};

/* ─── Achievements ──────────────────────────────────────────────────── */
export const ACHIEVEMENTS = [
  // Tasks
  { id: 'first_task',   cat: 'Tasks',   rarity: 'common',    icon: '✅', title: 'Task Starter',      desc: 'Complete your first task',           xp: 50,  coins: 20,  check: s          => (s.tasks||[]).filter(t=>t.done).length>=1 },
  { id: 'task_5',       cat: 'Tasks',   rarity: 'common',    icon: '📋', title: 'Getting Momentum',   desc: 'Complete 5 tasks',                   xp: 80,  coins: 30,  check: s          => (s.tasks||[]).filter(t=>t.done).length>=5 },
  { id: 'task_25',      cat: 'Tasks',   rarity: 'uncommon',  icon: '📊', title: 'Momentum Keeper',    desc: 'Complete 25 tasks',                  xp: 150, coins: 60,  check: s          => (s.tasks||[]).filter(t=>t.done).length>=25 },
  { id: 'task_50',      cat: 'Tasks',   rarity: 'rare',      icon: '🏆', title: 'Task Dominator',     desc: 'Complete 50 tasks',                  xp: 300, coins: 100, check: s          => (s.tasks||[]).filter(t=>t.done).length>=50 },
  // Focus
  { id: 'first_focus',  cat: 'Focus',   rarity: 'common',    icon: '⏱️', title: 'First Session',      desc: 'Complete your first focus session',  xp: 60,  coins: 25,  check: s          => (s.focusSessions||[]).length>=1 },
  { id: 'focus_5',      cat: 'Focus',   rarity: 'common',    icon: '🍅', title: 'Focus Habit',        desc: 'Complete 5 focus sessions',          xp: 100, coins: 40,  check: s          => (s.focusSessions||[]).length>=5 },
  { id: 'focus_25',     cat: 'Focus',   rarity: 'uncommon',  icon: '🧠', title: 'Focus Addict',       desc: 'Complete 25 focus sessions',         xp: 200, coins: 80,  check: s          => (s.focusSessions||[]).length>=25 },
  { id: 'focus_10h',    cat: 'Focus',   rarity: 'rare',      icon: '⏰', title: 'Ten-Hour Club',      desc: 'Study for 10+ hours total',          xp: 250, coins: 100, check: s          => (s.focusSessions||[]).reduce((a,x)=>a+(x.mins||0),0)>=600 },
  { id: 'focus_100h',   cat: 'Focus',   rarity: 'legendary', icon: '💯', title: 'Century Scholar',    desc: 'Study for 100+ hours total',         xp: 500, coins: 250, check: s          => (s.focusSessions||[]).reduce((a,x)=>a+(x.mins||0),0)>=6000 },
  // Streak
  { id: 'streak_3',     cat: 'Streak',  rarity: 'common',    icon: '🔥', title: 'On Fire',            desc: 'Achieve a 3-day study streak',       xp: 80,  coins: 30,  check: (s,str)    => str>=3 },
  { id: 'streak_7',     cat: 'Streak',  rarity: 'uncommon',  icon: '⚡', title: 'Week Warrior',       desc: 'Achieve a 7-day study streak',       xp: 200, coins: 80,  check: (s,str)    => str>=7 },
  { id: 'streak_14',    cat: 'Streak',  rarity: 'rare',      icon: '💫', title: 'Fortnight Force',    desc: 'Achieve a 14-day study streak',      xp: 350, coins: 140, check: (s,str)    => str>=14 },
  { id: 'streak_30',    cat: 'Streak',  rarity: 'epic',      icon: '🌟', title: 'Unstoppable',        desc: 'Achieve a 30-day study streak',      xp: 500, coins: 200, check: (s,str)    => str>=30 },
  // Exams
  { id: 'first_exam',   cat: 'Exams',   rarity: 'common',    icon: '📚', title: 'Exam Tracker',       desc: 'Add your first exam',                xp: 40,  coins: 15,  check: s          => (s.exams||[]).length>=1 },
  { id: 'exam_80',      cat: 'Exams',   rarity: 'uncommon',  icon: '🎯', title: 'Exam Ready',         desc: 'Reach 80%+ prep on any exam',        xp: 200, coins: 80,  check: s          => (s.exams||[]).some(e=>(e.prep||0)>=80) },
  { id: 'exam_100',     cat: 'Exams',   rarity: 'rare',      icon: '🎓', title: 'Fully Prepared',     desc: 'Reach 100% prep on any exam',        xp: 350, coins: 150, check: s          => (s.exams||[]).some(e=>(e.prep||0)>=100) },
  // Notes
  { id: 'first_note',   cat: 'Notes',   rarity: 'common',    icon: '📝', title: 'Note Taker',         desc: 'Create your first note',             xp: 30,  coins: 10,  check: s          => (s.notes||[]).length>=1 },
  { id: 'note_10',      cat: 'Notes',   rarity: 'uncommon',  icon: '📓', title: 'Knowledge Recorder', desc: 'Create 10 notes',                    xp: 100, coins: 40,  check: s          => (s.notes||[]).length>=10 },
  // Level milestones
  { id: 'level_5',      cat: 'Levels',  rarity: 'rare',      icon: '🌟', title: 'Rising Scholar',     desc: 'Reach Level 5',                      xp: 0,   coins: 150, check: (s,_,lv)   => lv>=5 },
  { id: 'level_8',      cat: 'Levels',  rarity: 'epic',      icon: '🔱', title: 'Elite Scholar',      desc: 'Reach Level 8',                      xp: 0,   coins: 300, check: (s,_,lv)   => lv>=8 },
  { id: 'level_10',     cat: 'Levels',  rarity: 'legendary', icon: '👑', title: 'Legendary',          desc: 'Reach Level 10 — you are the best',  xp: 0,   coins: 500, check: (s,_,lv)   => lv>=10 },
];

/* ─── Daily Quests ──────────────────────────────────────────────────── */
export const DAILY_QUESTS = [
  {
    id: 'dq_focus_1',   icon: '⏱️', title: 'Quick Focus',   desc: 'Complete 1 focus session today',
    xp: 80,  coins: 30, target: 1,
    progress: (s, d) => (s.focusSessions||[]).filter(x => x.date === d).length,
  },
  {
    id: 'dq_focus_60',  icon: '🧠', title: 'Hour of Power', desc: 'Study 60 min total today',
    xp: 120, coins: 50, target: 60,
    progress: (s, d) => (s.focusSessions||[]).filter(x => x.date === d).reduce((a,x)=>a+(x.mins||0),0),
  },
  {
    id: 'dq_sessions2', icon: '🍅', title: 'Double Down',   desc: 'Complete 2 sessions today',
    xp: 100, coins: 40, target: 2,
    progress: (s, d) => (s.focusSessions||[]).filter(x => x.date === d).length,
  },
  {
    id: 'dq_clean',     icon: '🛡️', title: 'Pure Focus',    desc: 'Complete a distraction-free session',
    xp: 90,  coins: 35, target: 1,
    progress: (s, d) => (s.focusSessions||[]).filter(x => x.date === d && !x.distracted).length,
  },
  {
    id: 'dq_note',      icon: '📝', title: 'Note Maker',    desc: 'Create a note today',
    xp: 60,  coins: 20, target: 1,
    progress: (s, d) => (s.notes||[]).filter(x => x.date === d).length,
  },
];

/* ─── Weekly Challenges ─────────────────────────────────────────────── */
export const WEEKLY_CHALLENGES = [
  {
    id: 'wc_5days',  icon: '📆', title: 'Consistent Studier', desc: 'Study on 5 different days this week',
    xp: 250, coins: 100, target: 5,
    progress: (s, wd) => new Set((s.focusSessions||[]).filter(x=>wd.includes(x.date)).map(x=>x.date)).size,
  },
  {
    id: 'wc_5hours', icon: '⏰', title: 'Focus Marathon',     desc: 'Study for 5+ hours this week',
    xp: 300, coins: 120, target: 300,
    progress: (s, wd) => (s.focusSessions||[]).filter(x=>wd.includes(x.date)).reduce((a,x)=>a+(x.mins||0),0),
  },
  {
    id: 'wc_10sess', icon: '🍅', title: 'Session King',        desc: 'Complete 10 sessions this week',
    xp: 200, coins: 80,  target: 10,
    progress: (s, wd) => (s.focusSessions||[]).filter(x=>wd.includes(x.date)).length,
  },
  {
    id: 'wc_tasks',  icon: '✅', title: 'Task Blitz',          desc: 'Complete 5 tasks this week',
    xp: 180, coins: 70,  target: 5,
    progress: (s, wd) => (s.tasks||[]).filter(t=>t.done && t.completedAt && wd.includes(t.completedAt)).length,
  },
];

/* ─── Skill Tree branches ───────────────────────────────────────────── */
export const SKILL_BRANCHES = [
  {
    id: 'focus', label: 'Focus', color: '#14d6b8', icon: '🎯',
    nodes: [
      { id: 'f1', title: 'First Session',  desc: '1 focus session',            check: s       => (s.focusSessions||[]).length>=1 },
      { id: 'f2', title: '5 Sessions',     desc: '5 sessions done',            check: s       => (s.focusSessions||[]).length>=5 },
      { id: 'f3', title: 'Long Session',   desc: 'One session ≥ 60 min',       check: s       => (s.focusSessions||[]).some(x=>x.mins>=60) },
      { id: 'f4', title: '10-Hour Club',   desc: '10+ total study hours',      check: s       => (s.focusSessions||[]).reduce((a,x)=>a+(x.mins||0),0)>=600 },
      { id: 'f5', title: 'Focus Master',   desc: 'Complete 25 sessions',       check: s       => (s.focusSessions||[]).length>=25 },
    ],
  },
  {
    id: 'discipline', label: 'Discipline', color: '#f0c84a', icon: '🔥',
    nodes: [
      { id: 'd1', title: 'Day 1',          desc: 'Begin your streak',          check: (s,str) => str>=1 },
      { id: 'd2', title: '3-Day Streak',   desc: '3 days straight',            check: (s,str) => str>=3 },
      { id: 'd3', title: 'Week Streak',    desc: '7-day streak',               check: (s,str) => str>=7 },
      { id: 'd4', title: 'Fortnight',      desc: '14-day streak',              check: (s,str) => str>=14 },
      { id: 'd5', title: 'Unstoppable',    desc: '30-day streak',              check: (s,str) => str>=30 },
    ],
  },
  {
    id: 'tasks', label: 'Tasks', color: '#39ff9a', icon: '✅',
    nodes: [
      { id: 't1', title: 'First Task',     desc: 'Complete 1 task',            check: s       => (s.tasks||[]).filter(t=>t.done).length>=1 },
      { id: 't2', title: '5 Tasks',        desc: '5 tasks completed',          check: s       => (s.tasks||[]).filter(t=>t.done).length>=5 },
      { id: 't3', title: '15 Tasks',       desc: '15 tasks completed',         check: s       => (s.tasks||[]).filter(t=>t.done).length>=15 },
      { id: 't4', title: '30 Tasks',       desc: '30 tasks completed',         check: s       => (s.tasks||[]).filter(t=>t.done).length>=30 },
      { id: 't5', title: 'Task Legend',    desc: '50 tasks completed',         check: s       => (s.tasks||[]).filter(t=>t.done).length>=50 },
    ],
  },
  {
    id: 'exams', label: 'Exam Prep', color: '#ff9532', icon: '📚',
    nodes: [
      { id: 'e1', title: 'Exam Aware',     desc: 'Add your first exam',        check: s       => (s.exams||[]).length>=1 },
      { id: 'e2', title: '50% Ready',      desc: '50%+ prep on any exam',      check: s       => (s.exams||[]).some(e=>(e.prep||0)>=50) },
      { id: 'e3', title: '75% Ready',      desc: '75%+ prep on any exam',      check: s       => (s.exams||[]).some(e=>(e.prep||0)>=75) },
      { id: 'e4', title: 'Exam Ready',     desc: '90%+ prep on any exam',      check: s       => (s.exams||[]).some(e=>(e.prep||0)>=90) },
      { id: 'e5', title: 'Exam Slayer',    desc: 'Full 100% prep on an exam',  check: s       => (s.exams||[]).some(e=>(e.prep||0)>=100) },
    ],
  },
];

/* ─── Reward Store ──────────────────────────────────────────────────── */
export const STORE_ITEMS = [
  { id: 'badge_flame',    type: 'badge',  icon: '🔥', title: 'Flame Badge',    desc: 'Show your fiery dedication',       cost: 100, accent: '#ff6b35' },
  { id: 'badge_crystal',  type: 'badge',  icon: '💎', title: 'Crystal Badge',  desc: 'Only for the elite studier',       cost: 200, accent: '#58c4dc' },
  { id: 'badge_crown',    type: 'badge',  icon: '👑', title: 'Crown Badge',    desc: 'Lead by example, wear the crown',  cost: 350, accent: '#f0c84a' },
  { id: 'badge_star',     type: 'badge',  icon: '⭐', title: 'Star Badge',     desc: 'You are a shining star',           cost: 150, accent: '#fbbf24' },
  { id: 'badge_shield',   type: 'badge',  icon: '🛡️', title: 'Focus Shield',   desc: 'Defender of focused study time',   cost: 120, accent: '#14d6b8' },
  { id: 'badge_rocket',   type: 'badge',  icon: '🚀', title: 'Rocket Badge',   desc: 'Your progress is launching',       cost: 180, accent: '#a855f7' },
  { id: 'theme_ocean',    type: 'theme',  icon: '🌊', title: 'Ocean Theme',    desc: 'Deep blue calm — coming soon',     cost: 400, accent: '#0ea5e9', comingSoon: true },
  { id: 'theme_sunset',   type: 'theme',  icon: '🌅', title: 'Sunset Theme',   desc: 'Warm motivating palette — soon',   cost: 400, accent: '#f97316', comingSoon: true },
  { id: 'reward_break',   type: 'reward', icon: '☕', title: 'Mindful Break',  desc: "You've earned some rest today!",   cost: 50  },
  { id: 'reward_music',   type: 'reward', icon: '🎵', title: 'Focus Playlist', desc: 'Time to play some study music!',   cost: 75  },
];

/* ─── Helpers ───────────────────────────────────────────────────────── */
// Last 7 days as YYYY-MM-DD strings (oldest first)
export const getWeekDates = () =>
  Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    return d.toISOString().slice(0, 10);
  });
