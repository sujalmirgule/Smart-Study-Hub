/**
 * src/routes/group.routes.js
 */
const router = require('express').Router();
const ctrl   = require('../controllers/group.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { validate, stripForbiddenFields } = require('../middlewares/validate.middleware');
const { createGroupSchema, inviteMemberSchema } = require('../validators/group.validator');

router.use(authenticate);

router.get('/',              ctrl.list);
router.post('/',             stripForbiddenFields, validate(createGroupSchema),  ctrl.create);
router.get('/:id',           ctrl.get);
router.post('/:id/invite',   validate(inviteMemberSchema),  ctrl.invite);
router.delete('/:id',        ctrl.remove);
router.get('/:id/members',   ctrl.getMembers);

module.exports = router;
