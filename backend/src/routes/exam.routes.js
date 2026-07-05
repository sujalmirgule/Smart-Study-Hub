/**
 * src/routes/exam.routes.js
 */
const router = require('express').Router();
const ctrl   = require('../controllers/exam.controller');
const { authenticate }     = require('../middlewares/auth.middleware');
const { validate, stripForbiddenFields, requireNonEmptyBody } = require('../middlewares/validate.middleware');
const { createExamSchema, updateExamSchema }                   = require('../validators/exam.validator');

router.use(authenticate);

router.get('/',      ctrl.list);
router.post('/',     stripForbiddenFields, validate(createExamSchema), ctrl.create);
router.get('/:id',   ctrl.get);
router.patch('/:id', requireNonEmptyBody, stripForbiddenFields, validate(updateExamSchema), ctrl.update);
router.delete('/:id',ctrl.remove);

module.exports = router;
