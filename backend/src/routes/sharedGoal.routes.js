/**
 * src/routes/sharedGoal.routes.js
 */
const router = require('express').Router();
const ctrl   = require('../controllers/sharedGoal.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { validate, stripForbiddenFields } = require('../middlewares/validate.middleware');
const { createSharedGoalSchema, updateProgressSchema } = require('../validators/sharedGoal.validator');

router.use(authenticate);

router.get('/',                  ctrl.list);
router.post('/',                 stripForbiddenFields, validate(createSharedGoalSchema), ctrl.create);
router.patch('/:id/progress',    validate(updateProgressSchema), ctrl.updateProgress);
router.delete('/:id',            ctrl.remove);

module.exports = router;
