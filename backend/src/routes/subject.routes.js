const router      = require('express').Router();
const ctrl        = require('../controllers/subject.controller');
const { authenticate } = require('../middlewares/auth.middleware');

router.use(authenticate);

router.get('/',     ctrl.list);
router.post('/',    ctrl.create);
router.patch('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
