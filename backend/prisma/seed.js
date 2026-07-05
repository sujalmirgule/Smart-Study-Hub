/**
 * prisma/seed.js
 * Seeds default achievements and quests.
 * Run: node prisma/seed.js
 */
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const ACHIEVEMENTS = [
  { key: 'first_task',     title: 'First Step',       description: 'Complete your first task',         icon: '✅', xpReward: 25,  coinReward: 5,  rarity: 'common'    },
  { key: 'task_10',        title: 'Task Hunter',       description: 'Complete 10 tasks',               icon: '🎯', xpReward: 50,  coinReward: 10, rarity: 'common'    },
  { key: 'task_50',        title: 'Productivity Pro',  description: 'Complete 50 tasks',               icon: '⚡', xpReward: 150, coinReward: 30, rarity: 'rare'      },
  { key: 'task_100',       title: 'Century Maker',     description: 'Complete 100 tasks',              icon: '💯', xpReward: 300, coinReward: 60, rarity: 'epic'      },
  { key: 'first_focus',    title: 'In the Zone',       description: 'Complete your first focus session', icon: '🎧', xpReward: 25,  coinReward: 5,  rarity: 'common'    },
  { key: 'focus_1h',       title: 'Hour of Power',     description: 'Focus for 60 minutes in one day',icon: '⏱️', xpReward: 75,  coinReward: 15, rarity: 'common'    },
  { key: 'focus_5h',       title: 'Deep Worker',       description: 'Focus for 5 hours in one day',   icon: '🔥', xpReward: 200, coinReward: 40, rarity: 'rare'      },
  { key: 'streak_3',       title: 'Getting Consistent',description: '3-day study streak',             icon: '🔥', xpReward: 50,  coinReward: 10, rarity: 'common'    },
  { key: 'streak_7',       title: 'Week Warrior',      description: '7-day study streak',             icon: '📅', xpReward: 100, coinReward: 25, rarity: 'rare'      },
  { key: 'streak_30',      title: 'Relentless',        description: '30-day study streak',            icon: '👑', xpReward: 500, coinReward: 100, rarity: 'legendary' },
  { key: 'first_exam',     title: 'Exam Ready',        description: 'Add your first exam',            icon: '📝', xpReward: 20,  coinReward: 5,  rarity: 'common'    },
  { key: 'exam_prep_80',   title: 'Almost There',      description: 'Reach 80% prep on any exam',     icon: '📚', xpReward: 75,  coinReward: 15, rarity: 'rare'      },
  { key: 'exam_prep_100',  title: 'Fully Prepared',    description: 'Reach 100% prep on any exam',    icon: '🏆', xpReward: 150, coinReward: 30, rarity: 'epic'      },
  { key: 'night_owl',      title: 'Night Owl',         description: 'Complete a focus session after midnight', icon: '🦉', xpReward: 50, coinReward: 10, rarity: 'rare' },
  { key: 'early_bird',     title: 'Early Bird',        description: 'Complete a focus session before 7am', icon: '🌅', xpReward: 50, coinReward: 10, rarity: 'rare'  },
  { key: 'level_5',        title: 'Rising Scholar',    description: 'Reach Level 5',                  icon: '⭐', xpReward: 100, coinReward: 20, rarity: 'rare'      },
  { key: 'level_10',       title: 'Grandmaster',       description: 'Reach Level 10',                 icon: '🌟', xpReward: 500, coinReward: 100, rarity: 'legendary' },
  { key: 'first_note',     title: 'Note Taker',        description: 'Create your first note',         icon: '📓', xpReward: 15,  coinReward: 3,  rarity: 'common'    },
  { key: 'friend_1',       title: 'Social Learner',    description: 'Add your first study friend',    icon: '🤝', xpReward: 30,  coinReward: 5,  rarity: 'common'    },
  { key: 'all_tasks_today',title: 'Daily Crusher',     description: 'Complete all tasks due today',   icon: '💪', xpReward: 100, coinReward: 20, rarity: 'rare'      },
  { key: 'perfect_week',   title: 'Perfect Week',      description: 'Study every day for a week',     icon: '📆', xpReward: 250, coinReward: 50, rarity: 'epic'      },
];

const QUESTS = [
  // Daily
  { key: 'daily_2_tasks',       title: 'Task Warrior',    description: 'Complete 2 tasks',          type: 'daily',  targetValue: 2,  xpReward: 30,  coinReward: 8,  icon: '✅' },
  { key: 'daily_focus_30',      title: 'Focus Sprint',    description: 'Focus for 30 minutes',      type: 'daily',  targetValue: 30, xpReward: 40,  coinReward: 10, icon: '⏱️' },
  { key: 'daily_focus_60',      title: 'Deep Focus',      description: 'Focus for 60 minutes',      type: 'daily',  targetValue: 60, xpReward: 75,  coinReward: 20, icon: '🎧' },
  { key: 'daily_add_task',      title: 'Plan Ahead',      description: 'Add 1 task to your list',   type: 'daily',  targetValue: 1,  xpReward: 15,  coinReward: 5,  icon: '📋' },
  { key: 'daily_revision',      title: 'Revision Run',    description: 'Mark 1 topic as revised',   type: 'daily',  targetValue: 1,  xpReward: 25,  coinReward: 8,  icon: '🔁' },
  // Weekly
  { key: 'weekly_10_tasks',     title: 'Power Week',      description: 'Complete 10 tasks',         type: 'weekly', targetValue: 10, xpReward: 150, coinReward: 40, icon: '🚀' },
  { key: 'weekly_focus_5h',     title: 'Marathon Focus',  description: 'Focus for 5 hours total',   type: 'weekly', targetValue: 300,xpReward: 200, coinReward: 50, icon: '🔥' },
  { key: 'weekly_streak',       title: 'Consistency',     description: 'Study 5 days this week',    type: 'weekly', targetValue: 5,  xpReward: 175, coinReward: 45, icon: '📅' },
  { key: 'weekly_exam_prep',    title: 'Exam Prepper',    description: 'Update exam progress 3 times', type: 'weekly', targetValue: 3, xpReward: 100, coinReward: 25, icon: '📚' },
];

async function main() {
  console.log('🌱 Seeding database...');

  // Upsert achievements
  for (const a of ACHIEVEMENTS) {
    await prisma.achievement.upsert({
      where:  { key: a.key },
      update: a,
      create: a,
    });
  }
  console.log(`  ✅ ${ACHIEVEMENTS.length} achievements seeded`);

  // Upsert quests
  for (const q of QUESTS) {
    await prisma.quest.upsert({
      where:  { key: q.key },
      update: q,
      create: q,
    });
  }
  console.log(`  ✅ ${QUESTS.length} quests seeded`);

  console.log('🎉 Seed complete!');
}

main()
  .catch((e) => { console.error('❌ Seed failed:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
