const express = require('express');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth.middleware');
const {
  createProperty,
  listProperties,
  getProperty,
  updateProperty,
  deleteProperty,
  myProperties,
  uploadPhoto,
} = require('../controllers/property.controller');

const router = express.Router();

// ── Host-only routes (specific paths before /:id param) ───
router.get('/host/mine', authenticate, requireRole('HOST'), myProperties);
router.post('/upload',   authenticate, requireRole('HOST'), express.json({ limit: '15mb' }), uploadPhoto);

// ── Public routes ─────────────────────────────────────────
router.get('/',    listProperties);
router.get('/:id', optionalAuth, getProperty);

// ── Host-only CRUD on a specific property ─────────────────
router.post('/',        authenticate, requireRole('HOST'), createProperty);
router.patch('/:id',    authenticate, requireRole('HOST'), updateProperty);
router.delete('/:id',   authenticate, requireRole('HOST'), deleteProperty);

module.exports = router;
