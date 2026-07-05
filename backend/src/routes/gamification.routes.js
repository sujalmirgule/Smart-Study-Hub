const router           = require('express').Router();
const ctrl             = require('../controllers/gamification.controller');
const { authenticate } = require('../middlewares/auth.middleware');

router.use(authenticate);

router.get('/summary',              ctrl.summary);
router.get('/stats',                ctrl.stats);
router.get('/achievements',         ctrl.achievements);
router.get('/quests/daily',         ctrl.dailyQuests);
router.get('/quests/weekly',        ctrl.weeklyQuests);
router.post('/quests/:questId/claim', ctrl.claimQuest);

module.exports = router;
