/**
 * quizService.js — Frontend service for Notes to Quiz.
 * Requires GEMINI_API_KEY on backend for generation.
 */
import api from './api';

export const quizService = {
  async generate(notes, type = 'mcq', title = 'My Quiz') {
    const res = await api.post('/quiz/generate', { notes, type, title });
    if (res.notConfigured) throw Object.assign(new Error(res.message), { notConfigured: true });
    return res.data;
  },
  async save(quiz) {
    const res = await api.post('/quiz', quiz);
    return res.data;
  },
  async list() {
    try {
      const res = await api.get('/quiz');
      return res.data || [];
    } catch { return []; }
  },
  async updateScore(id, score) {
    const res = await api.patch(`/quiz/${id}/score`, { score });
    return res.data;
  },
  async remove(id) {
    await api.delete(`/quiz/${id}`);
  },
};
