/**
 * api.js — Base fetch wrapper + all module helpers for the Smart Study Hub backend.
 *
 * Purpose: centralise every backend call so AppContext, AuthContext, and pages
 * never hard-code fetch() calls directly.
 *
 * Usage:
 *   import { tasksAPI, examsAPI, focusAPI } from './api'
 *   const { data } = await tasksAPI.list()
 */

const BASE = import.meta.env.VITE_API_URL || '/api';

// ─── Token store (in-memory for security) ────────────────────────────────────
let _accessToken = null;
export const setAccessToken = (t) => { _accessToken = t; };
export const getAccessToken = () => _accessToken;
export const clearAccessToken = () => { _accessToken = null; };

// ─── Core fetch wrapper ───────────────────────────────────────────────────────
async function request(method, path, body, retried = false) {
  const headers = { 'Content-Type': 'application/json' };
  if (_accessToken) headers['Authorization'] = `Bearer ${_accessToken}`;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    credentials: 'include',          // send httpOnly refreshToken cookie
    body: body != null ? JSON.stringify(body) : undefined,
  });

  // Auto-refresh on 401 (token expired) — only once, and never for auth routes
  const isAuthRoute = path.startsWith('/auth/');
  if (res.status === 401 && !retried && !isAuthRoute) {
    try {
      const refreshRes = await fetch(`${BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (refreshRes.ok) {
        const refreshJson = await refreshRes.json();
        const newToken = refreshJson?.data?.accessToken;
        if (newToken) {
          setAccessToken(newToken);
          return request(method, path, body, true);
        }
      }
    } catch { /* fall through */ }
  }

  const json = await res.json().catch(() => ({ success: false, message: res.statusText }));

  if (!res.ok) {
    const e = new Error(json.message || `API ${res.status}`);
    e.status = res.status;
    e.data   = json;
    throw e;
  }

  return json;
}

const api = {
  get:    (path)        => request('GET',    path),
  post:   (path, body)  => request('POST',   path, body),
  put:    (path, body)  => request('PUT',    path, body),
  patch:  (path, body)  => request('PATCH',  path, body),
  delete: (path)        => request('DELETE', path),
};

export default api;

// ─── Health check ─────────────────────────────────────────────────────────────
export async function checkBackend() {
  try {
    const r = await fetch(`${BASE.replace('/api', '')}/health`, {
      signal: AbortSignal.timeout(4000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data)  => api.post('/auth/register', data),
  login:    (data)  => api.post('/auth/login',    data),
  logout:   ()      => api.post('/auth/logout'),
  refresh:  ()      => api.post('/auth/refresh'),
};

// ─── User / Profile ───────────────────────────────────────────────────────────
export const userAPI = {
  getMe:          ()     => api.get('/user/me'),
  updateMe:       (data) => api.patch('/user/me', data),
  getSettings:    ()     => api.get('/user/settings'),
  updateSettings: (data) => api.patch('/user/settings', data),
  pingUsage:      (data) => api.post('/user/ping-usage', data),
};

// ─── Subjects ─────────────────────────────────────────────────────────────────
export const subjectsAPI = {
  list:   ()           => api.get('/subjects'),
  create: (data)       => api.post('/subjects', data),
  update: (id, data)   => api.patch(`/subjects/${id}`, data),
  remove: (id)         => api.delete(`/subjects/${id}`),
};

// ─── Tasks ────────────────────────────────────────────────────────────────────
export const tasksAPI = {
  list:   (params = '') => api.get(`/tasks${params}`),
  create: (data)        => api.post('/tasks', data),
  update: (id, data)    => api.patch(`/tasks/${id}`, data),
  toggle: (id)          => api.patch(`/tasks/${id}/toggle`),
  remove: (id)          => api.delete(`/tasks/${id}`),
};

// ─── Assignments ─────────────────────────────────────────────────────────────
export const assignmentsAPI = {
  list:   (params = '') => api.get(`/assignments${params}`),
  create: (data)        => api.post('/assignments', data),
  update: (id, data)    => api.patch(`/assignments/${id}`, data),
  remove: (id)          => api.delete(`/assignments/${id}`),
};

// ─── Exams ────────────────────────────────────────────────────────────────────
export const examsAPI = {
  list:   ()          => api.get('/exams'),
  create: (data)      => api.post('/exams', data),
  update: (id, data)  => api.patch(`/exams/${id}`, data),
  remove: (id)        => api.delete(`/exams/${id}`),
};

// ─── Notes ────────────────────────────────────────────────────────────────────
export const notesAPI = {
  list:      (params = '') => api.get(`/notes${params}`),
  create:    (data)        => api.post('/notes', data),
  update:    (id, data)    => api.patch(`/notes/${id}`, data),
  pin:       (id)          => api.patch(`/notes/${id}/pin`),
  remove:    (id)          => api.delete(`/notes/${id}`),
};

// ─── Focus Sessions ───────────────────────────────────────────────────────────
export const focusAPI = {
  list:     (params = '') => api.get(`/focus-sessions${params}`),
  create:   (data)        => api.post('/focus-sessions', data),
  start:    (data)        => api.post('/focus-sessions/start', data),
  stop:     (id, data)    => api.post(`/focus-sessions/${id}/stop`, data),
  complete: (id)          => api.post(`/focus-sessions/${id}/complete`),
  stats:    ()            => api.get('/focus-sessions/stats'),
  weekly:   ()            => api.get('/focus-sessions/weekly'),
  remove:   (id)          => api.delete(`/focus-sessions/${id}`),
};

// ─── Planner ──────────────────────────────────────────────────────────────────
export const plannerAPI = {
  getBlocks:   ()          => api.get('/planner'),
  addBlock:    (data)      => api.post('/planner/blocks', data),
  updateBlock: (id, data)  => api.patch(`/planner/blocks/${id}`, data),
  removeBlock: (id)        => api.delete(`/planner/blocks/${id}`),
};

// ─── Schedule ─────────────────────────────────────────────────────────────────
export const scheduleAPI = {
  list:   ()          => api.get('/schedule'),
  create: (data)      => api.post('/schedule', data),
  update: (id, data)  => api.patch(`/schedule/${id}`, data),
  remove: (id)        => api.delete(`/schedule/${id}`),
};

// ─── Analytics ────────────────────────────────────────────────────────────────
export const analyticsAPI = {
  weekly:         () => api.get('/analytics/weekly'),
  subjects:       () => api.get('/analytics/subjects'),
  streak:         () => api.get('/analytics/streak'),
  heatmap:        () => api.get('/analytics/heatmap'),
  completionRate: () => api.get('/analytics/completion-rate'),
};

// ─── Gamification ─────────────────────────────────────────────────────────────
export const gamAPI = {
  summary:      ()       => api.get('/gamification/summary'),
  stats:        ()       => api.get('/gamification/stats'),
  achievements: ()       => api.get('/gamification/achievements'),
  dailyQuests:  ()       => api.get('/gamification/quests/daily'),
  weeklyQuests: ()       => api.get('/gamification/quests/weekly'),
  claimQuest:   (questId) => api.post(`/gamification/quests/${questId}/claim`),
};

// ─── Friends ──────────────────────────────────────────────────────────────────
export const friendsAPI = {
  list:         ()    => api.get('/friends'),
  listRequests: ()    => api.get('/friends/requests'),
  sendRequest:  (data) => api.post('/friends/request', data),
  accept:       (id)  => api.patch(`/friends/requests/${id}/accept`),
  reject:       (id)  => api.delete(`/friends/requests/${id}`),
  remove:       (id)  => api.delete(`/friends/${id}`),
};

// ─── Notifications ────────────────────────────────────────────────────────────
export const notifAPI = {
  list:       ()   => api.get('/notifications'),
  markRead:   (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: ()  => api.patch('/notifications/read-all'),
  remove:     (id) => api.delete(`/notifications/${id}`),
};

// ─── Resources ────────────────────────────────────────────────────────────────
export const resourcesAPI = {
  list:   ()      => api.get('/resources/saved'),
  save:   (data)  => api.post('/resources/save', data),
  remove: (id)    => api.delete(`/resources/saved/${id}`),
};

// ─── Revision ─────────────────────────────────────────────────────────────────
export const revisionAPI = {
  generate: (data)      => api.post('/revision/generate', data),
  savePlan: (data)      => api.post('/revision/plans', data),
  listPlans: ()         => api.get('/revision/plans'),
  update:   (id, data)  => api.put(`/revision/plans/${id}`, data),
  remove:   (id)        => api.delete(`/revision/plans/${id}`),
};

// ─── Study Rooms ──────────────────────────────────────────────────────────────
export const roomsAPI = {
  list:   ()      => api.get('/rooms'),
  create: (data)  => api.post('/rooms', data),
  get:    (id)    => api.get(`/rooms/${id}`),
  join:   (code)  => api.post('/rooms/join', { code }),
  leave:  (id)    => api.post(`/rooms/${id}/leave`),
  members:(id)    => api.get(`/rooms/${id}/members`),
  remove: (id)    => api.delete(`/rooms/${id}`),
};

// ─── Groups ───────────────────────────────────────────────────────────────────
export const groupsAPI = {
  list:   ()      => api.get('/groups'),
  create: (data)  => api.post('/groups', data),
  invite: (id, data) => api.post(`/groups/${id}/invite`, data),
  remove: (id)    => api.delete(`/groups/${id}`),
};

// ─── Shared Goals ─────────────────────────────────────────────────────────────
export const sharedGoalsAPI = {
  list:           ()           => api.get('/shared-goals'),
  create:         (data)       => api.post('/shared-goals', data),
  updateProgress: (id, pct)    => api.patch(`/shared-goals/${id}/progress`, { pct }),
  remove:         (id)         => api.delete(`/shared-goals/${id}`),
};

// ─── Alerts ───────────────────────────────────────────────────────────────────
export const alertsAPI = {
  list:    () => api.get('/alerts'),
  dismiss: (id) => api.delete(`/alerts/${id}`),
};
