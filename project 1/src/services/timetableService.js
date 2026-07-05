/**
 * timetableService.js — Frontend service for Timetable Wizard.
 *
 * Strategy:
 *  1. Try backend endpoint (pure algorithm, no AI key needed)
 *  2. If backend is offline → run the same algorithm client-side
 *
 * This means "Generate Timetable" always works with one click,
 * even when the backend server isn't running.
 */
import api from './api';

/* ── Client-side timetable algorithm ────────────────────────────
 * Mirrors the backend /timetable/generate logic.
 * Distributes sessions across 7 days weighted by subject priority.
 * Respects dailyHours, sessionMins, and preferred slot times.
 */
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const SLOT_TIMES = {
  morning:   ['06:00', '07:00', '08:00', '09:00', '10:00'],
  afternoon: ['12:00', '13:00', '14:00', '15:00'],
  evening:   ['17:00', '18:00', '19:00'],
  night:     ['21:00', '22:00'],
};

function generateLocally({ subjects, dailyHours, slots, sessionMins }) {
  const times      = (slots || ['morning']).flatMap(s => SLOT_TIMES[s] || []);
  const sessPerDay = Math.max(1, Math.min(
    Math.floor((dailyHours * 60) / sessionMins),
    times.length,
  ));
  const totalWeight = subjects.reduce((a, s) => a + (s.priority || 2), 0);

  // Urgency boost: subjects with near-term exams get +1 priority
  const today = new Date();
  const boosted = subjects.map(s => {
    let w = s.priority || 2;
    if (s.examDate) {
      const daysLeft = Math.ceil((new Date(s.examDate) - today) / 86400000);
      if (daysLeft > 0 && daysLeft <= 14) w += 1;
    }
    return { ...s, weight: w };
  });
  const totalW = boosted.reduce((a, s) => a + s.weight, 0);

  const grid = {};
  DAYS.forEach(day => {
    const daySlots = [];
    let t = 0;
    // Round-robin weighted allocation
    for (const s of boosted) {
      const count = Math.max(1, Math.round((s.weight / totalW) * sessPerDay));
      for (let i = 0; i < count && t < times.length; i++, t++) {
        daySlots.push({ time: times[t], subject: s.name, topic: '', duration: sessionMins });
      }
    }
    // Sort by time so earliest session is first
    daySlots.sort((a, b) => a.time.localeCompare(b.time));
    grid[day] = daySlots;
  });

  return { grid, source: 'client' };
}

export const timetableService = {
  /**
   * Generate a weekly timetable.
   * Tries backend first; falls back to client-side algorithm if offline.
   * @param {{ subjects, dailyHours, slots, sessionMins }} params
   * @returns {{ grid: Object, source: 'backend'|'client' }}
   */
  async generate(params) {
    try {
      const res = await api.post('/timetable/generate', params);
      if (!res.success) throw new Error(res.message || 'Backend error');
      return { ...res.data, source: 'backend' };
    } catch (e) {
      // Only fall back for network errors (backend offline)
      // Re-throw validation/logic errors from the backend
      const isNetworkError = e.message?.toLowerCase().includes('fetch') ||
                             e.message?.toLowerCase().includes('network') ||
                             e.status >= 500;
      if (!isNetworkError) throw e;
      console.info('[timetableService] Backend offline — generating timetable locally');
      return generateLocally(params);
    }
  },

  async get() {
    try {
      const res = await api.get('/timetable');
      return res.data;
    } catch { return null; }
  },

  async save(grid, params) {
    try {
      const res = await api.put('/timetable', { grid, params });
      return res.data;
    } catch { return null; } // offline — local save via dispatch is enough
  },
};
