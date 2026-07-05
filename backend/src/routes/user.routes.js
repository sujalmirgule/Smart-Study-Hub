/**
 * src/routes/user.routes.js
 */
const router    = require('express').Router();
const ctrl      = require('../controllers/user.controller');
const { authenticate }     = require('../middlewares/auth.middleware');
const { validate, stripForbiddenFields, requireNonEmptyBody } = require('../middlewares/validate.middleware');
const { updateUserSchema, updateSettingsSchema }              = require('../validators/user.validator');

router.use(authenticate);

router.get('/me',           ctrl.getMe);
router.patch('/me',         requireNonEmptyBody, stripForbiddenFields, validate(updateUserSchema),    ctrl.updateMe);
router.get('/settings',     ctrl.getSettings);
router.patch('/settings',   requireNonEmptyBody, validate(updateSettingsSchema), ctrl.updateSettings);
router.post('/ping-usage',  ctrl.pingUsage);

module.exports = router;
