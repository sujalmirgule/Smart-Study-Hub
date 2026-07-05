/**
 * src/routes/auth.routes.js
 */
const router        = require('express').Router();
const ctrl          = require('../controllers/auth.controller');
const { validate, stripForbiddenFields } = require('../middlewares/validate.middleware');
const { authRateLimiter }               = require('../middlewares/rateLimiter.middleware');
const { registerSchema, loginSchema, refreshSchema, forgotPasswordSchema, resetPasswordSchema } = require('../validators/auth.validator');

router.post('/register',        stripForbiddenFields, validate(registerSchema),        ctrl.register);
router.post('/login',           authRateLimiter,      validate(loginSchema),           ctrl.login);
router.post('/logout',          ctrl.logout);
router.post('/refresh',         ctrl.refresh);
router.post('/forgot-password', validate(forgotPasswordSchema), ctrl.forgotPassword);
router.post('/reset-password',  validate(resetPasswordSchema),  ctrl.resetPassword);

module.exports = router;
