/**
 * revisionService.js
 *
 * Pure algorithm — no external API needed.
 * Generates an exam-focused revision roadmap:
 *   Phase 1: Concept Review
 *   Phase 2: Question Practice
 *   Phase 3: Mock Tests
 *   Phase 4: Final Revision
 *
 * Distributes topics across available days with phase weighting.
 */

const PHASES = [
  { id: 'concept',   label: 'Concept Review',    emoji: '📖', weight: 0.35, color: '#14d6b8' },
  { id: 'practice',  label: 'Question Practice',  emoji: '✏️',  weight: 0.35, color: '#39ff9a' },
  { id: 'mock',      label: 'Mock Test',          emoji: '📝', weight: 0.15, color: '#f0c84a' },
  { id: 'final',     label: 'Final Revision',     emoji: '🔁', weight: 0.15, color: '#ff9532' },
];

/**
 * @param {Object} params
 * @param {string}   params.examTitle
 * @param {string[]} params.topics         - list of topic strings to revise
 * @param {string}   params.examDate       - ISO date string
 * @param {number}   params.availableDays  - number of days left for revision
 * @returns {{ plan: PlanItem[], meta: object }}
 */
exports.generate = (params) => {
  const { examTitle, topics = [], examDate, availableDays } = params;

  if (!topics.length)    throw new Error('At least one topic required');
  if (availableDays < 1) throw new Error('availableDays must be >= 1');

  const days     = Math.min(availableDays, 60); // cap at 60 days
  const today    = new Date(); today.setHours(0, 0, 0, 0);
  const examDay  = new Date(examDate); examDay.setHours(0, 0, 0, 0);

  // Compute actual available days (use min of requested and days till exam - 1)
  const daysToExam  = Math.max(1, Math.round((examDay - today) / 86_400_000));
  const effectiveDays = Math.min(days, daysToExam - 1 > 0 ? daysToExam - 1 : 1);

  // How many days per phase
  const phaseDays = PHASES.map(p => ({
    ...p,
    days: Math.max(1, Math.round(p.weight * effectiveDays)),
  }));

  // Normalize
  let usedDays = phaseDays.reduce((a, p) => a + p.days, 0);
  while (usedDays > effectiveDays) { phaseDays[phaseDays.length - 1].days--; usedDays-- }
  while (usedDays < effectiveDays) { phaseDays[0].days++;                    usedDays++ }

  // Build plan items day by day
  const plan = [];
  let dayOffset = 0;

  for (const phase of phaseDays) {
    // Distribute topics across phase days
    const topicsPerDay = Math.max(1, Math.ceil(topics.length / phase.days));

    for (let d = 0; d < phase.days; d++) {
      const date     = new Date(today);
      date.setDate(today.getDate() + dayOffset);
      const topicSlice = topics.slice(d * topicsPerDay, (d + 1) * topicsPerDay);

      plan.push({
        day:       dayOffset + 1,
        date:      date.toISOString().slice(0, 10),
        phase:     phase.id,
        phaseLabel:phase.label,
        emoji:     phase.emoji,
        color:     phase.color,
        topics:    topicSlice.length > 0 ? topicSlice : topics, // repeat if more days than topics
        done:      false,
      });

      dayOffset++;
    }
  }

  // Add exam day entry
  plan.push({
    day:       dayOffset + 1,
    date:      examDay.toISOString().slice(0, 10),
    phase:     'exam',
    phaseLabel:'Exam Day 🎯',
    emoji:     '🏆',
    color:     '#ff5b5b',
    topics:    ["Good luck! You've got this."],
    done:      false,
    isExamDay: true,
  });

  return {
    plan,
    meta: {
      examTitle,
      examDate,
      effectiveDays,
      topicsCount: topics.length,
      generatedAt: new Date().toISOString(),
    },
  };
};
