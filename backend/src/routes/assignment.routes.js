const router           = require('express').Router();
const ctrl             = require('../controllers/assignment.controller');
const { authenticate } = require('../middlewares/auth.middleware');

router.use(authenticate);

router.get('/',       ctrl.list);
router.post('/',      ctrl.create);
router.get('/:id',    ctrl.getOne);
router.patch('/:id',  ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
