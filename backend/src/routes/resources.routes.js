/**
 * resources.routes.js
 * Proxy routes for YouTube + Google Books APIs.
 * API keys are kept SERVER-SIDE only — never exposed to the frontend.
 */
const router     = require('express').Router();
const { authenticate } = require('../middlewares/auth.middleware');
const ctrl       = require('../controllers/resources.controller');

// Search routes (no auth required — public search)
router.get('/videos',      ctrl.searchVideos);
router.get('/books',       ctrl.searchBooks);

// Saved resources (auth required)
router.use(authenticate);
router.get('/saved',       ctrl.getSaved);
router.post('/saved',      ctrl.saveResource);
router.delete('/saved/:id',ctrl.removeResource);

module.exports = router;
