const express = require('express');
const {
  listFiles,
  uploadFile,
  getFileDetails,
  updateFile,
  downloadFile,
  previewFile,
  trashFile,
  restoreFile,
  permanentlyDeleteFile,
} = require('../controllers/fileController');
const {
  listVersions,
  uploadNewVersion,
  downloadVersion,
  restoreVersion,
} = require('../controllers/versionController');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { handleSingleUpload } = require('../middleware/upload');

const router = express.Router();

router.use(authenticate);

router.get('/', listFiles);
router.post('/upload', requireRole('admin', 'member'), handleSingleUpload, uploadFile);

router.get('/:fileId', getFileDetails);
router.patch('/:fileId', requireRole('admin', 'member'), updateFile);
router.get('/:fileId/download', downloadFile);
router.get('/:fileId/preview', previewFile);
router.delete('/:fileId', requireRole('admin', 'member'), trashFile);
router.post('/:fileId/restore', requireRole('admin', 'member'), restoreFile);
router.delete('/:fileId/permanent', requireRole('admin', 'member'), permanentlyDeleteFile);

// File version management
router.get('/:fileId/versions', listVersions);
router.post('/:fileId/versions', requireRole('admin', 'member'), handleSingleUpload, uploadNewVersion);
router.get('/:fileId/versions/:versionId/download', downloadVersion);
router.post('/:fileId/versions/:versionId/restore', requireRole('admin', 'member'), restoreVersion);

module.exports = router;
