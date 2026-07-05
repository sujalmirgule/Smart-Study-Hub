/**
 * ai.routes.js
 * Proxy routes for Gemini AI chat. API key stays SERVER-SIDE only.
 */
const router = require('express').Router();
const { authenticate } = require('../middlewares/auth.middleware');
const ctrl   = require('../controllers/ai.controller');

router.use(authenticate);
router.post('/chat',          ctrl.chat);
router.get('/history',        ctrl.getHistory);
router.delete('/history',     ctrl.clearHistory);

module.exports = router;
