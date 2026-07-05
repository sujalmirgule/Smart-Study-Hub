/**
 * src/routes/planner.routes.js
 */
const router = require('express').Router();
const ctrl   = require('../controllers/planner.controller');
const { authenticate }     = require('../middlewares/auth.middleware');
const { validate, stripForbiddenFields, requireNonEmptyBody } = require('../middlewares/validate.middleware');
const { createPlannerBlockSchema, updatePlannerBlockSchema }   = require('../validators/planner.validator');

router.use(authenticate);

router.get('/',             ctrl.get);
router.post('/blocks',      stripForbiddenFields, validate(createPlannerBlockSchema), ctrl.create);
router.patch('/blocks/:id', requireNonEmptyBody, stripForbiddenFields, validate(updatePlannerBlockSchema), ctrl.update);
router.delete('/blocks/:id',ctrl.remove);

module.exports = router;
