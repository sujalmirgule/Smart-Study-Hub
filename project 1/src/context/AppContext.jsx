/**
 * AppContext.jsx — API-backed state management for Smart Study Hub.
 *
 * ► localStorage is GONE. All data is fetched from / persisted to the backend.
 * ► All exported function signatures are UNCHANGED so no page component breaks.
 * ► On mount: loads all user data from the backend (requires valid access token).
 * ► Each mutation calls the backend first, then updates local state optimistically.
 */
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext';
import {
  tasksAPI, examsAPI, notesAPI, focusAPI, plannerAPI, scheduleAPI,
  subjectsAPI, gamAPI, roomsAPI, groupsAPI, sharedGoalsAPI,
  resourcesAPI, userAPI, revisionAPI,
} from '../services/api';
import { computeBaseCoins } from './gamificationUtils';

/* ─── Pure helpers (no dependency on storage) ─────────────────────────────── */
const todayStr = () => new Date().toISOString().slice(0, 10);
const fmtTime  = () => new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
const uid      = (p = 'id') => `${p}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export const computeDays    = (dateStr) => {
  const target = new Date(dateStr);
  const today  = new Date(); today.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((target - today) / 86_400_000));
};
export const computeUrgency = (days) => days <= 3 ? 'urgent' : days <= 10 ? 'medium' : 'low';

/* ─── Streak helpers (exported for Dashboard) ─────────────────────────────── */
export const computeStreak = (sessions = []) => {
  if (sessions.length === 0) return 0;
  const studiedDates = new Set(sessions.map(s => s.date?.slice(0, 10)));
  const today  = new Date(); today.setHours(0, 0, 0, 0);
  const todayS = today.toISOString().slice(0, 10);
  const yest   = new Date(today); yest.setDate(yest.getDate() - 1);
  const yesterS = yest.toISOString().slice(0, 10);
  if (!studiedDates.has(todayS) && !studiedDates.has(yesterS)) return 0;
  const start = studiedDates.has(todayS) ? new Date(today) : new Date(yest);
  let streak = 0;
  const check = new Date(start);
  while (studiedDates.has(check.toISOString().slice(0, 10))) {
    streak++;
    check.setDate(check.getDate() - 1);
  }
  return streak;
};

export const computeBestStreak = (sessions = []) => {
  if (sessions.length === 0) return 0;
  const dates = [...new Set(sessions.map(s => s.date?.slice(0, 10)))].sort();
  if (dates.length === 0) return 0;
  let best = 1, curr = 1;
  for (let i = 1; i < dates.length; i++) {
    const diff = (new Date(dates[i]) - new Date(dates[i - 1])) / 86_400_000;
    if (diff === 1) { curr++; best = Math.max(best, curr); }
    else curr = 1;
  }
  return best;
};

/* ─── localStorage helper for monthly plans (local-only until backend endpoint added) ── */
const MONTHLY_PLANS_KEY = 'ssh_monthly_plans';
const loadMonthlyPlans = (email) => {
  if (!email) return [];
  try { return JSON.parse(localStorage.getItem(`${MONTHLY_PLANS_KEY}_${email}`) || '[]'); } catch { return []; }
};
const saveMonthlyPlans = (email, plans) => {
  if (!email) return;
  try { localStorage.setItem(`${MONTHLY_PLANS_KEY}_${email}`, JSON.stringify(plans)); } catch { /* quota */ }
};

/* ─── Empty initial state (never written to localStorage) ─────────────────── */
const EMPTY = {
  user:          { name: '', role: '', goal: '', avatar: '?', gmail: '', phone: '', level: '' },
  subjects:      [],
  tasks:         [],
  schedule:      [],
  planner:       { Mon: [], Tue: [], Wed: [], Thu: [], Fri: [], Sat: [], Sun: [] },
  monthlyPlans:  [],   // exact-date entries — local only, future: backend /planner/monthly
  exams:         [],
  notes:         [],
  focusSessions: [],
  studyRooms:    [],
  groups:        [],
  sharedGoals:   [],
  alerts:        [],
  savedResources: [],
  gamification: {
    bonusXP: 0, bonusCoins: 0, spentCoins: 0,
    achievementsEarned: [], dailyQuestsClaimed: [],
    weeklyClaimed: [], purchasedRewards: [], equippedBadge: null,
    totalXp: 0, level: 1, coins: 0, streak: 0, achievements: [], dailyQuests: [], weeklyQuests: [],
  },
  settings: {
    dailyGoalHours: 6, dailyGoalSessions: 8, weeklyTargetHours: 40,
    notifications: true, reminders: true, examAlerts: true, weeklyReport: false, focusDND: true,
  },
};

/* ─── Decorate exam with computed days/urgency ───────────────────────────── */
const decorateExam = (e) => ({
  ...e,
  date:    e.date ? new Date(e.date).toISOString().slice(0, 10) : e.date,
  days:    computeDays(e.date),
  urgency: computeUrgency(computeDays(e.date)),
  prep:    e.chapters > 0 ? Math.min(100, Math.round((e.done / e.chapters) * 100)) : (e.prep || 0),
  topics:  Array.isArray(e.topics) ? e.topics : (e.topics ? e.topics.split(',').map(t => t.trim()) : []),
});

/* ─── Context ────────────────────────────────────────────────────────────── */
const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const { isLoggedIn, user: authUser } = useAuth();
  const [state, setState]     = useState({ ...EMPTY, monthlyPlans: [] });
  const [dataLoading, setDataLoading] = useState(false);

  /* ── generic updater ── */
  const updateState = useCallback((key, value) => {
    setState(prev => ({
      ...prev,
      [key]: typeof value === 'function' ? value(prev[key]) : value,
    }));
  }, []);

  /* ══════════════════════════════════════════════════════════════════════════
     BOOT — load all user data from backend when user is authenticated
  ══════════════════════════════════════════════════════════════════════════ */
  useEffect(() => {
    if (!isLoggedIn) {
      setState({ ...EMPTY, monthlyPlans: [] });
      return;
    }

    let cancelled = false;
    const load = async () => {
      setDataLoading(true);
      try {
        // Fire all read requests in parallel
        const [
          tasksRes, examsRes, notesRes, focusRes,
          plannerRes, scheduleRes, subjectsRes, gamRes,
          roomsRes, groupsRes, goalsRes, resourcesRes,
          settingsRes,
        ] = await Promise.allSettled([
          tasksAPI.list('?limit=200'),
          examsAPI.list(),
          notesAPI.list('?limit=200'),
          focusAPI.list('?limit=100'),
          plannerAPI.getBlocks(),
          scheduleAPI.list(),
          subjectsAPI.list(),
          gamAPI.summary(),
          roomsAPI.list(),
          groupsAPI.list(),
          sharedGoalsAPI.list(),
          resourcesAPI.list(),
          userAPI.getSettings(),
        ]);

        if (cancelled) return;

        const get = (result, fallback) =>
          result.status === 'fulfilled' ? (result.value?.data ?? fallback) : fallback;

        const tasks         = get(tasksRes, []);
        const exams         = get(examsRes, []).map(decorateExam);
        const notes         = get(notesRes, []);
        const focusSessions = get(focusRes, []).map(s => ({
          ...s,
          date: s.date ? new Date(s.date).toLocaleDateString('en-CA') : s.date
        }));
        const plannerGrouped = get(plannerRes, {});
        const schedule      = get(scheduleRes, []);
        const subjects      = get(subjectsRes, []);
        const gamSummary    = get(gamRes, {});
        const studyRooms    = get(roomsRes, []);
        const groups        = get(groupsRes, []);
        const sharedGoals   = get(goalsRes, []);
        const savedResources = get(resourcesRes, []);
        const settings      = { ...EMPTY.settings, ...get(settingsRes, {}) };

        // Normalise planner: ensure all 7 days exist
        const planner = { Mon: [], Tue: [], Wed: [], Thu: [], Fri: [], Sat: [], Sun: [] };
        Object.keys(plannerGrouped).forEach(day => {
          if (planner[day] !== undefined) planner[day] = plannerGrouped[day] || [];
        });

        // Normalise user from authUser + existing state
        const userObj = {
          ...EMPTY.user,
          name:   authUser?.name  || '',
          gmail:  authUser?.email || '',
          phone:  authUser?.phone || '',
          level:  authUser?.level || '',
          goal:   authUser?.goal  || '',
          avatar: authUser?.name
            ? authUser.name.trim().split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2)
            : '?',
        };

        setState(prev => ({
          user:          userObj,
          subjects:      subjects.length > 0 ? subjects : EMPTY.subjects,
          tasks,
          schedule,
          planner,
          monthlyPlans:  loadMonthlyPlans(authUser?.email),
          exams,
          notes,
          focusSessions,
          studyRooms,
          groups,
          sharedGoals,
          alerts:        [],
          savedResources,
          settings,
          gamification: {
            ...EMPTY.gamification,
            ...gamSummary,
          },
        }));
      } catch (err) {
        console.error('[AppContext] Boot load failed:', err);
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    };

    load();
    return () => { cancelled = true; };
  }, [isLoggedIn, authUser]);

  /* ══════════════════════════════════════════════════════════════════════════
     USER / SETTINGS
  ══════════════════════════════════════════════════════════════════════════ */
  const updateUser = useCallback(async (userData) => {
    try {
      const res = await userAPI.updateMe(userData);
      const updated = res?.data || userData;
      setState(prev => {
        const parts = (updated.name || prev.user.name).trim().split(' ').filter(Boolean);
        const avatar = parts.length > 0 ? parts.map(p => p[0]).join('').toUpperCase().slice(0, 2) : '?';
        return { ...prev, user: { ...prev.user, ...updated, avatar } };
      });
    } catch (err) {
      console.error('[updateUser]', err);
      // Optimistic update even if API fails
      setState(prev => {
        const parts = (userData.name || prev.user.name).trim().split(' ').filter(Boolean);
        const avatar = parts.length > 0 ? parts.map(p => p[0]).join('').toUpperCase().slice(0, 2) : '?';
        return { ...prev, user: { ...prev.user, ...userData, avatar } };
      });
    }
  }, []);

  const updateSettings = useCallback(async (updates) => {
    try {
      const res = await userAPI.updateSettings(updates);
      updateState('settings', prev => ({ ...prev, ...(res?.data || updates) }));
    } catch {
      updateState('settings', prev => ({ ...prev, ...updates }));
    }
  }, [updateState]);

  /* ══════════════════════════════════════════════════════════════════════════
     TASKS
  ══════════════════════════════════════════════════════════════════════════ */
  const addTask = useCallback(async (task) => {
    const tempId = uid('t');
    // Optimistic insert
    updateState('tasks', prev => [{ ...task, id: tempId, done: false, status: task.status || 'not-started', progress: task.progress ?? 0 }, ...prev]);
    try {
      const res = await tasksAPI.create(task);
      const created = res?.data;
      if (created) {
        updateState('tasks', prev => prev.map(t => t.id === tempId ? { ...created } : t));
      }
    } catch (err) {
      console.error('[addTask]', err);
      updateState('tasks', prev => prev.filter(t => t.id !== tempId));
    }
  }, [updateState]);

  const updateTask = useCallback(async (id, updates) => {
    updateState('tasks', prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
    try {
      const res = await tasksAPI.update(id, updates);
      if (res?.data) updateState('tasks', prev => prev.map(t => t.id === id ? { ...res.data } : t));
    } catch (err) { console.error('[updateTask]', err); }
  }, [updateState]);

  const toggleTask = useCallback(async (id) => {
    // Optimistic
    updateState('tasks', prev => prev.map(t =>
      t.id === id ? { ...t, done: !t.done, status: !t.done ? 'done' : 'not-started', progress: !t.done ? 100 : t.progress } : t
    ));
    try {
      const res = await tasksAPI.toggle(id);
      if (res?.data) updateState('tasks', prev => prev.map(t => t.id === id ? { ...res.data } : t));
    } catch (err) { console.error('[toggleTask]', err); }
  }, [updateState]);

  const deleteTask = useCallback(async (id) => {
    updateState('tasks', prev => prev.filter(t => t.id !== id));
    try { await tasksAPI.remove(id); } catch (err) { console.error('[deleteTask]', err); }
  }, [updateState]);

  /* ══════════════════════════════════════════════════════════════════════════
     EXAMS
  ══════════════════════════════════════════════════════════════════════════ */
  const addExam = useCallback(async (exam) => {
    const tempId = uid('e');
    const decorated = decorateExam({ ...exam, id: tempId });
    updateState('exams', prev => [...prev, decorated].sort((a, b) => new Date(a.date) - new Date(b.date)));
    try {
      const res = await examsAPI.create(exam);
      const created = res?.data;
      if (created) {
        updateState('exams', prev =>
          prev.map(e => e.id === tempId ? decorateExam(created) : e)
              .sort((a, b) => new Date(a.date) - new Date(b.date))
        );
      }
    } catch (err) {
      console.error('[addExam]', err);
      updateState('exams', prev => prev.filter(e => e.id !== tempId));
    }
  }, [updateState]);

  const updateExam = useCallback(async (id, updates) => {
    updateState('exams', prev => prev.map(e => {
      if (e.id !== id) return e;
      const merged = { ...e, ...updates };
      return decorateExam(merged);
    }));
    try {
      const res = await examsAPI.update(id, updates);
      if (res?.data) updateState('exams', prev => prev.map(e => e.id === id ? decorateExam(res.data) : e));
    } catch (err) { console.error('[updateExam]', err); }
  }, [updateState]);

  const deleteExam = useCallback(async (id) => {
    updateState('exams', prev => prev.filter(e => e.id !== id));
    try { await examsAPI.remove(id); } catch (err) { console.error('[deleteExam]', err); }
  }, [updateState]);

  const refreshExamDays = useCallback(() => {
    updateState('exams', prev => prev.map(e => decorateExam(e)));
  }, [updateState]);

  /* ══════════════════════════════════════════════════════════════════════════
     SCHEDULE (today's timeline)
  ══════════════════════════════════════════════════════════════════════════ */
  const addScheduleItem = useCallback(async (item) => {
    const tempId = uid('sc');
    updateState('schedule', prev =>
      [...prev, { ...item, id: tempId }].sort((a, b) => a.time.localeCompare(b.time))
    );
    try {
      const res = await scheduleAPI.create(item);
      if (res?.data) updateState('schedule', prev =>
        prev.map(s => s.id === tempId ? res.data : s).sort((a, b) => a.time.localeCompare(b.time))
      );
    } catch (err) {
      console.error('[addScheduleItem]', err);
      updateState('schedule', prev => prev.filter(s => s.id !== tempId));
    }
  }, [updateState]);

  const updateScheduleItem = useCallback(async (id, updates) => {
    updateState('schedule', prev =>
      prev.map(s => s.id === id ? { ...s, ...updates } : s).sort((a, b) => a.time.localeCompare(b.time))
    );
    try { await scheduleAPI.update(id, updates); } catch (err) { console.error('[updateScheduleItem]', err); }
  }, [updateState]);

  const deleteScheduleItem = useCallback(async (id) => {
    updateState('schedule', prev => prev.filter(s => s.id !== id));
    try { await scheduleAPI.remove(id); } catch (err) { console.error('[deleteScheduleItem]', err); }
  }, [updateState]);

  /* ══════════════════════════════════════════════════════════════════════════
     PLANNER (weekly grid)
  ══════════════════════════════════════════════════════════════════════════ */
  const addPlannerBlock = useCallback(async (day, block) => {
    const subjectMap = { Mathematics: 'block-math', Physics: 'block-phy', Chemistry: 'block-chem', English: 'block-eng' };
    const cls = subjectMap[block.subject] || 'block-default';
    const tempId = uid('pb');
    updateState('planner', prev => {
      const dayBlocks = [...(prev[day] || []), { ...block, id: tempId, cls }];
      dayBlocks.sort((a, b) => a.time.localeCompare(b.time));
      return { ...prev, [day]: dayBlocks };
    });
    try {
      const res = await plannerAPI.addBlock({ ...block, day, cls });
      if (res?.data) {
        updateState('planner', prev => {
          const dayBlocks = prev[day].map(b => b.id === tempId ? { ...res.data } : b);
          return { ...prev, [day]: dayBlocks };
        });
      }
    } catch (err) {
      // Keep optimistic state — don't roll back, block stays visible even if backend is offline
      console.warn('[addPlannerBlock] backend unavailable, keeping local state:', err.message);
    }
  }, [updateState]);

  const deletePlannerBlock = useCallback(async (day, blockId) => {
    updateState('planner', prev => ({ ...prev, [day]: (prev[day] || []).filter(b => b.id !== blockId) }));
    try { await plannerAPI.removeBlock(blockId); } catch (err) { console.error('[deletePlannerBlock]', err); }
  }, [updateState]);

  /* ══════════════════════════════════════════════════════════════════════════
     MONTHLY PLANS  (local-first, exact-date — no backend yet)
  ══════════════════════════════════════════════════════════════════════════ */
  const addMonthlyPlan = useCallback((plan) => {
    const newPlan = {
      id:            uid('mp'),
      date:          plan.date,          // 'YYYY-MM-DD'
      time:          plan.time || '09:00',
      subject:       plan.subject || '',
      customSubject: plan.customSubject || '',
      finalSubject:  (plan.customSubject || '').trim() || plan.subject || 'General',
      description:   plan.description || '',
      color:         plan.color || '#14d6b8',
      type:          'monthly',
    };
    setState(prev => {
      const updated = [newPlan, ...prev.monthlyPlans];
      saveMonthlyPlans(prev.user?.gmail, updated);
      return { ...prev, monthlyPlans: updated };
    });
  }, []);

  const deleteMonthlyPlan = useCallback((id) => {
    setState(prev => {
      const updated = prev.monthlyPlans.filter(p => p.id !== id);
      saveMonthlyPlans(prev.user?.gmail, updated);
      return { ...prev, monthlyPlans: updated };
    });
  }, []);

  /* ══════════════════════════════════════════════════════════════════════════
     FOCUS SESSIONS
  ══════════════════════════════════════════════════════════════════════════ */
  const logFocusSession = useCallback(async (session) => {
    if (!session.mins || session.mins <= 0) return;
    const newSession = {
      id:               uid('fs'),
      subject:          session.subject || 'General',
      mins:             session.mins,
      time:             session.time || fmtTime(),
      date:             session.date || todayStr(),
      mode:             session.mode || 'Pomodoro',
      distracted:       session.distracted       || false,
      distractionCount: session.distractionCount || 0,
    };
    updateState('focusSessions', prev => [newSession, ...prev]);
    try {
      const res = await focusAPI.create({
        subject:    newSession.subject,
        mins:       newSession.mins,
        mode:       newSession.mode,
        distracted: newSession.distracted,
        distractionCount: newSession.distractionCount,
      });
      if (res?.data) {
        updateState('focusSessions', prev => prev.map(s => s.id === newSession.id ? { ...res.data, date: res.data.date?.slice(0, 10) } : s));
      }
    } catch (err) { console.error('[logFocusSession]', err); }
  }, [updateState]);

  const addFocusSession = useCallback((minutes) => {
    logFocusSession({ subject: 'General', mins: minutes, mode: 'Pomodoro' });
  }, [logFocusSession]);

  // Update focusSessions from a refreshed API response (used by FocusModePage after stop/complete)
  const refreshFocusSessions = useCallback(async () => {
    try {
      const res = await focusAPI.list('?limit=100');
      if (res?.data) {
        updateState('focusSessions', res.data.map(s => ({ ...s, date: s.date?.slice(0, 10) })));
      }
    } catch { /* ignore */ }
  }, [updateState]);

  /* ══════════════════════════════════════════════════════════════════════════
     NOTES
  ══════════════════════════════════════════════════════════════════════════ */
  const addNote = useCallback(async (note) => {
    const tempId = uid('n');
    updateState('notes', prev => [{ ...note, id: tempId, ts: 'Just now', date: todayStr() }, ...prev]);
    try {
      const res = await notesAPI.create(note);
      if (res?.data) updateState('notes', prev => prev.map(n => n.id === tempId ? res.data : n));
    } catch (err) {
      console.error('[addNote]', err);
      updateState('notes', prev => prev.filter(n => n.id !== tempId));
    }
  }, [updateState]);

  const updateNote = useCallback(async (id, updates) => {
    updateState('notes', prev => prev.map(n => n.id === id ? { ...n, ...updates, ts: 'Just now' } : n));
    try { await notesAPI.update(id, updates); } catch (err) { console.error('[updateNote]', err); }
  }, [updateState]);

  const deleteNote = useCallback(async (id) => {
    updateState('notes', prev => prev.filter(n => n.id !== id));
    try { await notesAPI.remove(id); } catch (err) { console.error('[deleteNote]', err); }
  }, [updateState]);

  const toggleNotePin = useCallback(async (id) => {
    updateState('notes', prev => prev.map(n => n.id === id ? { ...n, pinned: !n.pinned } : n));
    try { await notesAPI.pin(id); } catch (err) { console.error('[toggleNotePin]', err); }
  }, [updateState]);

  /* ══════════════════════════════════════════════════════════════════════════
     STUDY ROOMS
  ══════════════════════════════════════════════════════════════════════════ */
  const addStudyRoom = useCallback(async (room) => {
    const tempId = uid('r');
    const code = `${room.subject.slice(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
    updateState('studyRooms', prev => [
      { ...room, id: tempId, status: 'open', tag: '🟢 Open', code, joined: true, members: 1, host: 'You' },
      ...prev,
    ]);
    try {
      const res = await roomsAPI.create(room);
      if (res?.data) updateState('studyRooms', prev => prev.map(r => r.id === tempId ? res.data : r));
    } catch (err) {
      console.error('[addStudyRoom]', err);
      updateState('studyRooms', prev => prev.filter(r => r.id !== tempId));
    }
  }, [updateState]);

  const joinStudyRoom = useCallback(async (code) => {
    const res = await roomsAPI.join(code);
    if (res?.data) {
      updateState('studyRooms', prev => {
        if (prev.some(r => r.id === res.data.id)) return prev;
        return [res.data, ...prev];
      });
      return res.data;
    }
  }, [updateState]);

  const leaveStudyRoom = useCallback(async (id) => {
    updateState('studyRooms', prev => prev.filter(r => r.id !== id));
    try { await roomsAPI.leave(id); } catch (err) { console.error('[leaveStudyRoom]', err); }
  }, [updateState]);

  const toggleRoomJoin = useCallback((id) => {
    updateState('studyRooms', prev => prev.map(r =>
      r.id === id ? { ...r, joined: !r.joined, members: r.joined ? Math.max(0, r.members - 1) : r.members + 1 } : r
    ));
  }, [updateState]);

  const deleteStudyRoom = useCallback(async (id) => {
    updateState('studyRooms', prev => prev.filter(r => r.id !== id));
    try { await roomsAPI.remove(id); } catch (err) { console.error('[deleteStudyRoom]', err); }
  }, [updateState]);

  /* ══════════════════════════════════════════════════════════════════════════
     GROUPS
  ══════════════════════════════════════════════════════════════════════════ */
  const addGroup = useCallback(async (group) => {
    const tempId = uid('g');
    updateState('groups', prev => [{ ...group, id: tempId, members: ['You'], online: 1, goals: 0 }, ...prev]);
    try {
      const res = await groupsAPI.create(group);
      if (res?.data) updateState('groups', prev => prev.map(g => g.id === tempId ? res.data : g));
    } catch (err) {
      console.error('[addGroup]', err);
      updateState('groups', prev => prev.filter(g => g.id !== tempId));
    }
  }, [updateState]);

  const deleteGroup = useCallback(async (id) => {
    updateState('groups', prev => prev.filter(g => g.id !== id));
    try { await groupsAPI.remove(id); } catch (err) { console.error('[deleteGroup]', err); }
  }, [updateState]);

  /* ══════════════════════════════════════════════════════════════════════════
     SHARED GOALS
  ══════════════════════════════════════════════════════════════════════════ */
  const addSharedGoal = useCallback(async (goal) => {
    const tempId = uid('sg');
    updateState('sharedGoals', prev => [{ ...goal, id: tempId, pct: 0 }, ...prev]);
    try {
      const res = await sharedGoalsAPI.create(goal);
      if (res?.data) updateState('sharedGoals', prev => prev.map(g => g.id === tempId ? res.data : g));
    } catch (err) {
      console.error('[addSharedGoal]', err);
      updateState('sharedGoals', prev => prev.filter(g => g.id !== tempId));
    }
  }, [updateState]);

  const updateGoalProgress = useCallback(async (id, pct) => {
    updateState('sharedGoals', prev => prev.map(g => g.id === id ? { ...g, pct: Math.min(100, Math.max(0, pct)) } : g));
    try { await sharedGoalsAPI.updateProgress(id, pct); } catch (err) { console.error('[updateGoalProgress]', err); }
  }, [updateState]);

  const deleteSharedGoal = useCallback(async (id) => {
    updateState('sharedGoals', prev => prev.filter(g => g.id !== id));
    try { await sharedGoalsAPI.remove(id); } catch (err) { console.error('[deleteSharedGoal]', err); }
  }, [updateState]);

  /* ══════════════════════════════════════════════════════════════════════════
     ALERTS
  ══════════════════════════════════════════════════════════════════════════ */
  const dismissAlert = useCallback((id) => {
    updateState('alerts', prev => prev.filter(a => a.id !== id));
  }, [updateState]);

  /* ══════════════════════════════════════════════════════════════════════════
     SAVED RESOURCES
  ══════════════════════════════════════════════════════════════════════════ */
  const saveResource = useCallback(async (resource) => {
    updateState('savedResources', prev => {
      if (prev.some(r => r.url === resource.url)) return prev;
      return [{ ...resource, id: resource.id || uid('res') }, ...prev];
    });
    try { await resourcesAPI.save(resource); } catch (err) { console.error('[saveResource]', err); }
  }, [updateState]);

  const removeResource = useCallback(async (idOrUrl) => {
    updateState('savedResources', prev => prev.filter(r => r.id !== idOrUrl && r.url !== idOrUrl));
    try { await resourcesAPI.remove(idOrUrl); } catch (err) { console.error('[removeResource]', err); }
  }, [updateState]);

  /* ══════════════════════════════════════════════════════════════════════════
     DISPATCH shim — keeps ResourceFinder, TimetableWizard, RevisionPlanner working
  ══════════════════════════════════════════════════════════════════════════ */
  const dispatch = useCallback((action) => {
    switch (action.type) {
      case 'SAVE_RESOURCE':         saveResource(action.payload);   break;
      case 'REMOVE_SAVED_RESOURCE': removeResource(action.payload); break;
      case 'ADD_TASK':              addTask(action.payload);         break;
      case 'SET_PLANNER_FROM_TIMETABLE':
        updateState('planner', () => {
          const grid = { Mon: [], Tue: [], Wed: [], Thu: [], Fri: [], Sat: [], Sun: [] };
          (action.payload || []).forEach(b => {
            if (!grid[b.day]) return;
            grid[b.day].push({ id: uid('pb'), time: b.time, subject: b.subject, topic: b.topic || '', cls: 'block-default' });
          });
          return grid;
        });
        break;
      default:
        console.warn('[AppContext dispatch] Unknown action:', action.type);
    }
  }, [saveResource, removeResource, addTask, updateState]);

  /* ══════════════════════════════════════════════════════════════════════════
     GAMIFICATION — backed by /api/gamification/* but also keep local cache
  ══════════════════════════════════════════════════════════════════════════ */
  const [gamToast, setGamToast] = useState(null);
  const toastTimer = useRef(null);
  const triggerGamToast = useCallback((toast) => {
    setGamToast({ ...toast, _id: Date.now() });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setGamToast(null), 2800);
  }, []);

  const claimDailyQuest = useCallback(async (questId, xp, coins) => {
    const dateKey = todayStr();
    setState(prev => {
      const gam = prev.gamification || {};
      if ((gam.dailyQuestsClaimed || []).some(x => x.date === dateKey && x.questId === questId)) return prev;
      return {
        ...prev,
        gamification: {
          ...gam,
          bonusXP:            (gam.bonusXP    || 0) + xp,
          bonusCoins:         (gam.bonusCoins || 0) + coins,
          dailyQuestsClaimed: [...(gam.dailyQuestsClaimed || []), { date: dateKey, questId }],
        },
      };
    });
    try { await gamAPI.claimQuest(questId); } catch { /* ignore — optimistic */ }
  }, []);

  const claimWeeklyChallenge = useCallback(async (questId, xp, coins, weekKey) => {
    setState(prev => {
      const gam = prev.gamification || {};
      if ((gam.weeklyClaimed || []).some(x => x.weekKey === weekKey && x.questId === questId)) return prev;
      return {
        ...prev,
        gamification: {
          ...gam,
          bonusXP:      (gam.bonusXP    || 0) + xp,
          bonusCoins:   (gam.bonusCoins || 0) + coins,
          weeklyClaimed: [...(gam.weeklyClaimed || []), { weekKey, questId }],
        },
      };
    });
    try { await gamAPI.claimQuest(questId); } catch { /* ignore */ }
  }, []);

  const earnAchievement = useCallback((achId, xp, coins) => {
    setState(prev => {
      const gam = prev.gamification || {};
      if ((gam.achievementsEarned || []).includes(achId)) return prev;
      return {
        ...prev,
        gamification: {
          ...gam,
          bonusXP:            (gam.bonusXP    || 0) + xp,
          bonusCoins:         (gam.bonusCoins || 0) + coins,
          achievementsEarned: [...(gam.achievementsEarned || []), achId],
        },
      };
    });
  }, []);

  const purchaseStoreItem = useCallback((itemId, cost) => {
    setState(prev => {
      const gam        = prev.gamification || {};
      const baseCoins  = computeBaseCoins(prev);
      const totalCoins = baseCoins + (gam.bonusCoins || 0) - (gam.spentCoins || 0);
      if (totalCoins < cost) return prev;
      if ((gam.purchasedRewards || []).includes(itemId)) return prev;
      return {
        ...prev,
        gamification: {
          ...gam,
          spentCoins:       (gam.spentCoins || 0) + cost,
          purchasedRewards: [...(gam.purchasedRewards || []), itemId],
        },
      };
    });
  }, []);

  const equipBadge = useCallback((badgeId) => {
    setState(prev => ({
      ...prev,
      gamification: { ...(prev.gamification || {}), equippedBadge: badgeId },
    }));
  }, []);

  /* ─── context value ─── */
  const value = {
    state,
    dataLoading,
    dispatch,
    updateUser,
    updateSettings,
    addTask, updateTask, toggleTask, deleteTask,
    addExam, updateExam, deleteExam, refreshExamDays,
    addScheduleItem, updateScheduleItem, deleteScheduleItem,
    addPlannerBlock, deletePlannerBlock,
    addMonthlyPlan, deleteMonthlyPlan,
    logFocusSession, addFocusSession, refreshFocusSessions,
    addNote, updateNote, deleteNote, toggleNotePin,
    addStudyRoom, joinStudyRoom, leaveStudyRoom, toggleRoomJoin, deleteStudyRoom,
    addGroup, deleteGroup,
    addSharedGoal, updateGoalProgress, deleteSharedGoal,
    dismissAlert,
    saveResource, removeResource,
    computeDays, computeUrgency,
    gamToast, triggerGamToast,
    claimDailyQuest, claimWeeklyChallenge, earnAchievement,
    purchaseStoreItem, equipBadge,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useAppContext = () => useContext(AppContext);
