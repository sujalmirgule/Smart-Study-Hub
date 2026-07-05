/**
 * src/routes/alert.routes.js
 */
const router = require('express').Router();
const ctrl   = require('../controllers/alert.controller');
const { authenticate } = require('../middlewares/auth.middleware');

router.use(authenticate);
router.get('/',      ctrl.list);
router.delete('/:id',ctrl.remove);

module.exports = router;
