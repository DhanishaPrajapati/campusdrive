const express = require('express');
const {
  getOrganization,
  updateOrganization,
  listMembers,
  updateMemberRole,
  removeMember,
} = require('../controllers/orgController');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');

const router = express.Router();

router.use(authenticate);

router.get('/', getOrganization);
router.patch('/', requireRole('admin'), updateOrganization);
router.get('/members', listMembers);
router.patch('/members/:memberId/role', requireRole('admin'), updateMemberRole);
router.delete('/members/:memberId', requireRole('admin'), removeMember);

module.exports = router;
