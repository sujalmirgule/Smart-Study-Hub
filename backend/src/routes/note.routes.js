/**
 * src/routes/note.routes.js
 */
const router = require('express').Router();
const ctrl   = require('../controllers/note.controller');
const { authenticate }     = require('../middlewares/auth.middleware');
const { validate, stripForbiddenFields, requireNonEmptyBody } = require('../middlewares/validate.middleware');
const { createNoteSchema, updateNoteSchema }                   = require('../validators/note.validator');

router.use(authenticate);

router.get('/',          ctrl.list);
router.post('/',         stripForbiddenFields, validate(createNoteSchema), ctrl.create);
router.get('/:id',       ctrl.get);
router.patch('/:id',     requireNonEmptyBody, stripForbiddenFields, validate(updateNoteSchema), ctrl.update);
router.patch('/:id/pin', ctrl.togglePin);
router.delete('/:id',    ctrl.remove);

module.exports = router;
