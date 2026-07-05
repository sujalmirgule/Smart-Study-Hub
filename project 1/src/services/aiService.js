/**
 * aiService.js
 *
 * Frontend service for AI chat.
 * Priority chain:
 *   1. Backend Gemini proxy (GEMINI_API_KEY in backend/.env)
 *   2. Offline context-aware fallback (labeled clearly, no fake AI)
 *
 * The offline fallback generates suggestions from REAL user data only:
 *   - upcoming exams, pending tasks, focus session stats, streak
 * It does NOT pretend to be a real AI model.
 */
import api from './api';

/* ── Backend Gemini proxy ─────────────────────────────────────────────────── */
export const aiService = {
  /**
   * Send a message to the AI. Returns { reply: string }.
   * Throws with notConfigured: true if GEMINI_API_KEY not set.
   */
  async chat(messages, systemPrompt = '') {
    const res = await api.post('/ai/chat', { messages, systemPrompt });
    if (res.notConfigured) throw Object.assign(new Error(res.message), { notConfigured: true });
    return res.data; // { reply }
  },

  async getHistory() {
    try {
      const res = await api.get('/ai/history');
      return res.data || [];
    } catch {
      return [];
    }
  },

  async clearHistory() {
    await api.delete('/ai/history');
  },
};

/* ── Offline context-aware fallback ──────────────────────────────────────── */
const DISCLAIMER = '*(Smart Suggestions Mode — no AI model connected. Responses are based on your real study data.)*';

export function buildOfflineSuggestion(userMessage, userContext = {}) {
  const { exams = [], tasks = [], focusSessions = [], streak = 0, subjects = [] } = userContext;
  const msg = userMessage.toLowerCase();

  const upcomingExam = exams
    .filter(e => new Date(e.date) > new Date())
    .sort((a, b) => new Date(a.date) - new Date(b.date))[0];

  const pendingTasks = tasks.filter(t => !t.done);
  const todayStr     = new Date().toISOString().slice(0, 10);
  const todaySessions = focusSessions.filter(s => s.date?.startsWith?.(todayStr) || s.date === todayStr);

  // Pattern-match common questions
  if (msg.includes('study today') || msg.includes('what should i')) {
    const suggestions = [];
    if (upcomingExam) {
      const days = Math.round((new Date(upcomingExam.date) - new Date()) / 86_400_000);
      suggestions.push(`📚 **${upcomingExam.subject}** — exam in ${days} day${days !== 1 ? 's' : ''}, prioritize this!`);
    }
    if (pendingTasks.length > 0) {
      suggestions.push(`✅ Complete: **${pendingTasks[0].title}** (${pendingTasks[0].subject})`);
    }
    if (todaySessions.length === 0) {
      suggestions.push(`⏱️ Start a focus session — you haven't studied yet today.`);
    }
    const body = suggestions.length > 0
      ? suggestions.join('\n\n')
      : 'Add your subjects, tasks, and exams to get personalized suggestions!';
    return `${body}\n\n${DISCLAIMER}`;
  }

  if (msg.includes('streak') || msg.includes('progress')) {
    const streakMsg = streak > 0 ? `🔥 **${streak}-day streak** — keep it up!` : '🔥 Start your streak by completing a focus session today!';
    const sessMsg   = todaySessions.length > 0 ? `Today: ${todaySessions.length} focus session(s).` : 'No sessions today yet.';
    return `${streakMsg}\n\n${sessMsg}\n\n${DISCLAIMER}`;
  }

  if (msg.includes('plan') || msg.includes('timetable') || msg.includes('schedule')) {
    const subjectList = subjects.map(s => s.name).join(', ') || 'your subjects';
    return `📅 **Study Plan Tip**: Use the **Timetable Wizard** to auto-generate a schedule for ${subjectList}.\n\n**Quick tip**: Prioritize subjects with upcoming exams and study them in your best focus window (usually morning).\n\n${DISCLAIMER}`;
  }

  if (msg.includes('exam') || msg.includes('revision') || msg.includes('test')) {
    if (upcomingExam) {
      const days = Math.round((new Date(upcomingExam.date) - new Date()) / 86_400_000);
      return `📝 **${upcomingExam.subject} exam** is in **${days} days**.\n\nUse the **Revision Planner** to generate a day-by-day roadmap. Focus on weak topics first and leave the last 1-2 days for full revision.\n\n${DISCLAIMER}`;
    }
    return `📝 No upcoming exams found. Add exams in the **Exams** section to get tailored revision guidance.\n\n${DISCLAIMER}`;
  }

  if (msg.includes('tip') || msg.includes('technique') || msg.includes('remember')) {
    const tips = [
      '🧠 **Spaced repetition** works best — review material after 1 day, 3 days, 7 days, and 30 days.',
      '⏱️ **Pomodoro technique** — 25 min focus, 5 min break. After 4 rounds, take a 20-min break.',
      '✏️ **Active recall** is more effective than re-reading. Test yourself instead of highlighting.',
      '😴 **Sleep matters** — memory consolidates during sleep. Avoid all-nighters before exams.',
      '📖 **Feynman technique** — explain topics in simple language to solidify understanding.',
    ];
    return `${tips[Math.floor(Math.random() * tips.length)]}\n\n${DISCLAIMER}`;
  }

  // Generic fallback
  return `I can help you with study plans, exam prep, focus tips, and progress reviews!\n\nTry asking:\n- "What should I study today?"\n- "Give me tips for revision"\n- "How's my progress?"\n- "Help me plan for my ${upcomingExam?.subject || 'next'} exam"\n\n${DISCLAIMER}`;
}

/** Build a system prompt from user context for the real AI */
export function buildSystemPrompt(userContext = {}) {
  const { user = {}, exams = [], tasks = [], focusSessions = [], streak = 0, subjects = [] } = userContext;
  const upcomingExams = exams
    .filter(e => new Date(e.date) > new Date())
    .slice(0, 3)
    .map(e => `${e.subject} (${new Date(e.date).toLocaleDateString()})`)
    .join(', ');
  const pendingTasks   = tasks.filter(t => !t.done).slice(0, 3).map(t => t.title).join(', ');
  const subjectList    = subjects.map(s => s.name).join(', ');

  return `You are a friendly, knowledgeable AI study assistant for a student using Smart Study Hub.
Be concise, encouraging, and practical. Use markdown for formatting.

Student context:
- Name: ${user.name || 'Student'}
- Subjects: ${subjectList || 'Not set'}
- Current streak: ${streak} days
- Upcoming exams: ${upcomingExams || 'None'}
- Pending tasks: ${pendingTasks || 'None'}

Help with: study plans, concept explanations, exam prep, motivation, time management, and learning techniques.
Do not make up information about the student's grades or performance beyond what is shown above.`;
}
