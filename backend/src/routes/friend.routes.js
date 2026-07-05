const router           = require('express').Router();
const ctrl             = require('../controllers/friend.controller');
const { authenticate } = require('../middlewares/auth.middleware');

router.use(authenticate);

router.get('/',                      ctrl.list);
router.post('/request',              ctrl.sendRequest);
router.get('/requests',              ctrl.listRequests);
router.patch('/requests/:id/accept', ctrl.accept);
router.delete('/requests/:id',       ctrl.reject);
router.delete('/:friendId',          ctrl.remove);

module.exports = router;
