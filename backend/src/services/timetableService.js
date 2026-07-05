/**
 * timetableService.js
 *
 * Pure algorithm — no external API needed.
 * Generates a weekly study timetable from:
 *   subjects[], exams[], availableHours (per day), preferredSlots, priorities
 *
 * Algorithm:
 * 1. Compute urgency weight for each subject based on upcoming exam proximity
 * 2. Distribute daily hours across subjects proportional to urgency × priority
 * 3. Fit sessions into requested time slots (morning/afternoon/evening/night)
 * 4. Balance across Mon-Sun avoiding over-concentration
 */

const DAYS       = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SLOT_TIMES = {
  morning:   ['06:00', '07:00', '08:00', '09:00', '10:00'],
  afternoon: ['12:00', '13:00', '14:00', '15:00'],
  evening:   ['17:00', '18:00', '19:00', '20:00'],
  night:     ['21:00', '22:00'],
};

/**
 * @typedef SubjectInput
 * @property {string}  name
 * @property {number}  priority  1=low, 2=medium, 3=high
 * @property {string}  [examDate]  ISO date string (optional)
 *
 * @typedef GenerateParams
 * @property {SubjectInput[]} subjects
 * @property {number}  dailyHours     - total study hours per day (1-12)
 * @property {string[]} slots         - e.g. ['morning', 'evening']
 * @property {number}  sessionMins    - length of each study block in minutes (default 60)
 */
exports.generate = (params) => {
  const {
    subjects    = [],
    dailyHours  = 6,
    slots       = ['morning', 'evening'],
    sessionMins = 60,
  } = params;

  if (subjects.length === 0) throw new Error('At least one subject required');
  if (dailyHours < 1 || dailyHours > 14) throw new Error('dailyHours must be 1-14');

  const sessionsPerDay = Math.min(Math.floor((dailyHours * 60) / sessionMins), 8);

  // Compute weight per subject (priority × urgency boost)
  const today  = new Date(); today.setHours(0, 0, 0, 0);
  const scored = subjects.map(s => {
    let urgency = 1;
    if (s.examDate) {
      const days = Math.round((new Date(s.examDate) - today) / 86_400_000);
      urgency = days <= 0 ? 4 : days <= 3 ? 3.5 : days <= 7 ? 3 : days <= 14 ? 2 : days <= 30 ? 1.5 : 1;
    }
    return { ...s, weight: (s.priority || 2) * urgency };
  });

  const totalWeight = scored.reduce((a, s) => a + s.weight, 0);

  // Build time slot pool from requested slots
  const timesPool = slots.flatMap(slot => SLOT_TIMES[slot] || []);
  if (timesPool.length === 0) throw new Error('No valid slots provided');

  // For each day, allocate subject sessions
  const grid = {};
  DAYS.forEach(day => {
    const daySlots = [];
    let remaining  = sessionsPerDay;
    let slotIdx    = 0;

    // Distribute sessions by weight, round-robin through subjects
    const allocated = scored.map(s => ({
      subject: s.name,
      sessions: Math.max(1, Math.round((s.weight / totalWeight) * sessionsPerDay)),
    }));

    // Normalize to exact sessionsPerDay
    let total    = allocated.reduce((a, s) => a + s.sessions, 0);
    while (total > sessionsPerDay) { allocated[allocated.length - 1].sessions--; total-- }
    while (total < sessionsPerDay) { allocated[0].sessions++;                    total++ }

    for (const { subject, sessions } of allocated) {
      for (let i = 0; i < sessions && slotIdx < timesPool.length; i++, slotIdx++) {
        daySlots.push({
          time:     timesPool[slotIdx % timesPool.length],
          subject,
          topic:    '',   // user fills in later or wizard suggests
          duration: sessionMins,
        });
      }
    }

    // Sort by time
    daySlots.sort((a, b) => a.time.localeCompare(b.time));
    grid[day] = daySlots;
  });

  return {
    grid,
    meta: {
      sessionsPerDay,
      sessionMins,
      slots,
      generatedAt: new Date().toISOString(),
    },
  };
};
