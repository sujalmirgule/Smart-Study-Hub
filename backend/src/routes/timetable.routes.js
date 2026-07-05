/**
 * timetable.routes.js
 */
const router = require('express').Router();
const { authenticate } = require('../middlewares/auth.middleware');
const ctrl   = require('../controllers/timetable.controller');

router.use(authenticate);
router.post('/generate', ctrl.generate);
router.get('/',          ctrl.get);
router.put('/',          ctrl.save);

module.exports = router;
