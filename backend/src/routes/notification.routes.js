const router           = require('express').Router();
const ctrl             = require('../controllers/notification.controller');
const { authenticate } = require('../middlewares/auth.middleware');

router.use(authenticate);

router.get('/',            ctrl.list);
router.patch('/:id/read',  ctrl.markRead);
router.post('/read-all',   ctrl.readAll);
router.delete('/:id',      ctrl.remove);

module.exports = router;
