const multer = require('multer');
const { env } = require('../config/env');
const {
  getFileExtension,
  isAllowedExtension,
  getFileTypeMeta,
  verifyMagicBytes,
  ALLOWED_EXTENSIONS,
} = require('../utils/fileTypes');
const { formatBytes } = require('../utils/formatters');

const storage = multer.memoryStorage();

const baseUpload = multer({
  storage,
  limits: {
    fileSize: env.maxFileSizeBytes,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const ext = getFileExtension(file.originalname);
    if (!isAllowedExtension(ext)) {
      const allowedList = Object.keys(ALLOWED_EXTENSIONS)
        .filter((e) => e !== 'jpeg')
        .map((e) => `.${e.toUpperCase()}`)
        .join(', ');
      const err = new Error(`Unsupported file type ".${ext || 'unknown'}". Allowed: ${allowedList}`);
      err.statusCode = 400;
      err.code = 'UNSUPPORTED_FILE_TYPE';
      return cb(err);
    }

    const meta = getFileTypeMeta(ext);
    const mime = (file.mimetype || '').toLowerCase();
    if (mime && !meta.mimes.includes(mime)) {
      const err = new Error(
        `MIME type "${mime}" does not match the ".${ext}" file extension.`
      );
      err.statusCode = 400;
      err.code = 'INVALID_MIME_TYPE';
      return cb(err);
    }

    return cb(null, true);
  },
});

/**
 * Post-upload content validation verifying file signatures (magic bytes)
 * and organization-specific per-file size limit.
 */
function validateUploadedFile(req, res, next) {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      code: 'FILE_REQUIRED',
      message: 'Please attach a file to upload.',
    });
  }

  const orgMaxSize = req.organization?.maxFileSizeBytes || env.maxFileSizeBytes;
  if (req.file.size > orgMaxSize) {
    return res.status(413).json({
      success: false,
      code: 'FILE_TOO_LARGE',
      message: `File exceeds your organization's maximum file size of ${formatBytes(orgMaxSize)}.`,
    });
  }

  if (req.file.size === 0) {
    return res.status(400).json({
      success: false,
      code: 'EMPTY_FILE',
      message: 'Empty (0-byte) files cannot be uploaded.',
    });
  }

  const ext = getFileExtension(req.file.originalname);
  const validSignature = verifyMagicBytes(req.file.buffer, ext);
  if (!validSignature) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_FILE_SIGNATURE',
      message: `The uploaded file's content does not appear to be a valid .${ext.toUpperCase()} file.`,
    });
  }

  return next();
}

const handleSingleUpload = [baseUpload.single('file'), validateUploadedFile];

module.exports = { handleSingleUpload };
