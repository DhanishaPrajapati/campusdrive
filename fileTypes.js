const path = require('path');

const ALLOWED_EXTENSIONS = {
  pdf: {
    mimes: ['application/pdf'],
    category: 'document',
    resourceType: 'raw',
    previewable: true,
    previewMode: 'pdf',
  },
  docx: {
    mimes: [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/octet-stream',
      'application/zip',
    ],
    category: 'document',
    resourceType: 'raw',
    previewable: false,
    previewMode: 'none',
  },
  xlsx: {
    mimes: [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/octet-stream',
      'application/zip',
    ],
    category: 'spreadsheet',
    resourceType: 'raw',
    previewable: false,
    previewMode: 'none',
  },
  pptx: {
    mimes: [
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/octet-stream',
      'application/zip',
    ],
    category: 'presentation',
    resourceType: 'raw',
    previewable: false,
    previewMode: 'none',
  },
  jpg: {
    mimes: ['image/jpeg', 'image/jpg'],
    category: 'image',
    resourceType: 'image',
    previewable: true,
    previewMode: 'image',
  },
  jpeg: {
    mimes: ['image/jpeg', 'image/jpg'],
    category: 'image',
    resourceType: 'image',
    previewable: true,
    previewMode: 'image',
  },
  png: {
    mimes: ['image/png'],
    category: 'image',
    resourceType: 'image',
    previewable: true,
    previewMode: 'image',
  },
  txt: {
    mimes: ['text/plain', 'text/csv', 'application/octet-stream'],
    category: 'text',
    resourceType: 'raw',
    previewable: true,
    previewMode: 'text',
  },
  zip: {
    mimes: [
      'application/zip',
      'application/x-zip-compressed',
      'multipart/x-zip',
      'application/octet-stream',
    ],
    category: 'archive',
    resourceType: 'raw',
    previewable: false,
    previewMode: 'none',
  },
};

const CANONICAL_MIMES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  txt: 'text/plain; charset=utf-8',
  zip: 'application/zip',
};

function getFileExtension(filename = '') {
  return path.extname(filename).replace('.', '').toLowerCase();
}

function sanitizeFilename(filename = 'file') {
  const base = path.basename(filename);
  const cleaned = base
    .replace(/[\r\n\t<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, 180) || 'untitled';
}

function getFileTypeMeta(extension) {
  return ALLOWED_EXTENSIONS[String(extension || '').toLowerCase()] || null;
}

function isAllowedExtension(extension) {
  return Boolean(getFileTypeMeta(extension));
}

function verifyMagicBytes(buffer, extension) {
  if (!buffer || buffer.length === 0) return false;
  const ext = String(extension || '').toLowerCase();

  if (ext === 'pdf') {
    return buffer.slice(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === 'png') {
    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    return buffer.length >= 8 && buffer.slice(0, 8).equals(sig);
  }
  if (ext === 'jpg' || ext === 'jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === 'zip' || ext === 'docx' || ext === 'xlsx' || ext === 'pptx') {
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07) &&
      (buffer[3] === 0x04 || buffer[3] === 0x06 || buffer[3] === 0x08)
    );
  }
  if (ext === 'txt') {
    const sample = buffer.slice(0, 4096);
    for (let i = 0; i < sample.length; i += 1) {
      if (sample[i] === 0x00) return false;
    }
    return true;
  }
  return false;
}

function getCanonicalMime(extension, fallback) {
  return CANONICAL_MIMES[String(extension || '').toLowerCase()] || fallback || 'application/octet-stream';
}

function formatContentDisposition(type, filename) {
  const safe = sanitizeFilename(filename).replace(/"/g, '');
  const encoded = encodeURIComponent(safe);
  return `${type}; filename="${safe}"; filename*=UTF-8''${encoded}`;
}

module.exports = {
  ALLOWED_EXTENSIONS,
  CANONICAL_MIMES,
  getFileExtension,
  sanitizeFilename,
  getFileTypeMeta,
  isAllowedExtension,
  verifyMagicBytes,
  getCanonicalMime,
  formatContentDisposition,
};
