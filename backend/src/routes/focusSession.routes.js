/**
 * src/routes/focusSession.routes.js
 */
const router = require('express').Router();
const ctrl   = require('../controllers/focusSession.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { validate, stripForbiddenFields } = require('../middlewares/validate.middleware');
const { createFocusSessionSchema, startSessionSchema } = require('../validators/focusSession.validator');

router.use(authenticate);

router.get('/',              ctrl.list);
router.post('/',             stripForbiddenFields, validate(createFocusSessionSchema), ctrl.create);
router.get('/stats',         ctrl.stats);
router.get('/weekly',        ctrl.weekly);
router.post('/start',        validate(startSessionSchema), ctrl.start);
router.post('/:id/stop',     ctrl.stop);
router.post('/:id/complete', ctrl.complete);
router.delete('/:id',        ctrl.remove);

module.exports = router;
