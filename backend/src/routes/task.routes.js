/**
 * src/routes/task.routes.js
 */
const router = require('express').Router();
const ctrl   = require('../controllers/task.controller');
const { authenticate }     = require('../middlewares/auth.middleware');
const { validate, stripForbiddenFields, requireNonEmptyBody } = require('../middlewares/validate.middleware');
const { createTaskSchema, updateTaskSchema }                   = require('../validators/task.validator');

router.use(authenticate);

router.get('/',              ctrl.list);
router.post('/',             stripForbiddenFields, validate(createTaskSchema), ctrl.create);
router.get('/:id',           ctrl.get);
router.patch('/:id',         requireNonEmptyBody, stripForbiddenFields, validate(updateTaskSchema), ctrl.update);
router.patch('/:id/toggle',  ctrl.toggle);
router.delete('/:id',        ctrl.remove);

module.exports = router;
