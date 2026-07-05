/**
 * quiz.routes.js
 */
const router = require('express').Router();
const { authenticate } = require('../middlewares/auth.middleware');
const ctrl   = require('../controllers/quiz.controller');

router.use(authenticate);
router.post('/generate',   ctrl.generate);
router.post('/',           ctrl.save);
router.get('/',            ctrl.list);
router.patch('/:id/score', ctrl.updateScore);
router.delete('/:id',      ctrl.remove);

module.exports = router;
