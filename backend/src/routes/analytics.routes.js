/**
 * src/routes/analytics.routes.js
 */
const router = require('express').Router();
const ctrl   = require('../controllers/analytics.controller');
const { authenticate } = require('../middlewares/auth.middleware');

router.use(authenticate);
router.get('/weekly',          ctrl.weekly);
router.get('/subjects',        ctrl.subjects);
router.get('/streak',          ctrl.streak);
router.get('/heatmap',         ctrl.heatmap);
router.get('/completion-rate', ctrl.completionRate);

module.exports = router;
