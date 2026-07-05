/**
 * revision.routes.js
 */
const router = require('express').Router();
const { authenticate } = require('../middlewares/auth.middleware');
const ctrl   = require('../controllers/revision.controller');

router.use(authenticate);
router.post('/generate',   ctrl.generate);
router.post('/plans',      ctrl.savePlan);
router.get('/plans',       ctrl.list);
router.put('/plans/:id',   ctrl.update);
router.delete('/plans/:id',ctrl.remove);

module.exports = router;
