/**
 * src/routes/schedule.routes.js
 */
const router = require('express').Router();
const ctrl   = require('../controllers/schedule.controller');
const { authenticate }     = require('../middlewares/auth.middleware');
const { validate, stripForbiddenFields, requireNonEmptyBody } = require('../middlewares/validate.middleware');
const { createScheduleItemSchema, updateScheduleItemSchema }   = require('../validators/schedule.validator');

router.use(authenticate);

router.get('/',      ctrl.list);
router.post('/',     stripForbiddenFields, validate(createScheduleItemSchema), ctrl.create);
router.patch('/:id', requireNonEmptyBody, stripForbiddenFields, validate(updateScheduleItemSchema), ctrl.update);
router.delete('/:id',ctrl.remove);

module.exports = router;
