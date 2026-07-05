/**
 * revisionService.js — Frontend service for Revision Planner.
 * Uses backend's pure-algorithm endpoint (no AI key needed).
 */
import api from './api';

export const revisionService = {
  async generate(params) {
    const res = await api.post('/revision/generate', params);
    return res.data;
  },
  async list() {
    try {
      const res = await api.get('/revision');
      return res.data || [];
    } catch { return []; }
  },
  async update(id, body) {
    const res = await api.put(`/revision/${id}`, body);
    return res.data;
  },
  async remove(id) {
    await api.delete(`/revision/${id}`);
  },
};
