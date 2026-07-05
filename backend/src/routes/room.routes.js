/**
 * src/routes/room.routes.js
 */
const router = require('express').Router();
const ctrl   = require('../controllers/room.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { validate, stripForbiddenFields } = require('../middlewares/validate.middleware');
const { createRoomSchema, joinRoomSchema } = require('../validators/room.validator');

router.use(authenticate);

router.get('/',            ctrl.list);
router.post('/',           stripForbiddenFields, validate(createRoomSchema), ctrl.create);
router.get('/:id',         ctrl.get);
router.post('/join',       validate(joinRoomSchema), ctrl.join);
router.post('/:id/leave',  ctrl.leave);
router.delete('/:id',      ctrl.remove);
router.get('/:id/members', ctrl.getMembers);

module.exports = router;
