const express = require('express');
const {
  createShareLink,
  listShares,
  revokeShare,
  getPublicShare,
  downloadPublicShare,
  previewPublicShare,
} = require('../controllers/shareController');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');

const router = express.Router();

// Public token-verified endpoints (no login required, strictly scoped by hashed token)
router.get('/public/:token', getPublicShare);
router.get('/public/:token/download', downloadPublicShare);
router.get('/public/:token/preview', previewPublicShare);

// Protected organization-scoped share endpoints
router.use(authenticate);
router.get('/', listShares);
router.post('/file/:fileId', requireRole('admin', 'member'), createShareLink);
router.delete('/:shareId', requireRole('admin', 'member'), revokeShare);

module.exports = router;
