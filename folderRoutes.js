const express = require('express');
const {
  listFolders,
  createFolder,
  updateFolder,
  deleteFolder,
} = require('../controllers/folderController');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');

const router = express.Router();

router.use(authenticate);

router.get('/', listFolders);
router.post('/', requireRole('admin', 'member'), createFolder);
router.patch('/:folderId', requireRole('admin', 'member'), updateFolder);
router.delete('/:folderId', requireRole('admin', 'member'), deleteFolder);

module.exports = router;
