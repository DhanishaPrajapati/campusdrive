const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Readable } = require('stream');
const { cloudinary, isCloudinaryConfigured } = require('../config/cloudinary');
const { env } = require('../config/env');

function resolveProvider() {
  if (env.storageProvider === 'local') {
    return 'local';
  }
  return 'cloudinary';
}

function ensureLocalDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

/**
 * Upload a file buffer to Cloudinary (or local disk when STORAGE_PROVIDER=local).
 * Always prefixes storage key with tenant/organization ID for strict physical separation.
 */
async function uploadBuffer({ buffer, organizationId, extension, resourceType = 'raw', originalName }) {
  const provider = resolveProvider();
  const uniqueId = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const folderPath = `${env.cloudinary.folder}/org_${organizationId}`;

  if (provider === 'local') {
    const orgDir = path.join(env.localUploadDir, `org_${organizationId}`);
    ensureLocalDir(orgDir);
    const storedName = `${uniqueId}.${extension}`;
    const fullPath = path.join(orgDir, storedName);
    await fs.promises.writeFile(fullPath, buffer);
    return {
      storageProvider: 'local',
      storagePublicId: `org_${organizationId}/${storedName}`,
      storageUrl: `local://org_${organizationId}/${storedName}`,
      resourceType,
    };
  }

  if (!isCloudinaryConfigured()) {
    const err = new Error(
      'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env (or set STORAGE_PROVIDER=local for offline testing).'
    );
    err.statusCode = 503;
    err.code = 'STORAGE_NOT_CONFIGURED';
    throw err;
  }

  const cleanBase = String(originalName || 'file')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 40);

  const publicIdBase =
    resourceType === 'raw'
      ? `${cleanBase}_${uniqueId}.${extension}`
      : `${cleanBase}_${uniqueId}`;

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: folderPath,
        public_id: publicIdBase,
        resource_type: resourceType,
        use_filename: false,
        unique_filename: false,
        overwrite: false,
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }
        return resolve({
          storageProvider: 'cloudinary',
          storagePublicId: result.public_id,
          storageUrl: result.secure_url,
          resourceType: result.resource_type || resourceType,
        });
      }
    );

    Readable.from(buffer).pipe(uploadStream);
  });
}

async function getFileStream({ storageProvider, storagePublicId, storageUrl, resourceType = 'raw' }) {
  if (storageProvider === 'local') {
    const safeRelative = path.normalize(storagePublicId).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.join(env.localUploadDir, safeRelative);
    if (!fs.existsSync(fullPath)) {
      const err = new Error('Stored file was not found on disk.');
      err.statusCode = 404;
      throw err;
    }
    return fs.createReadStream(fullPath);
  }

  let fetchUrl = storageUrl;
  if (!fetchUrl && isCloudinaryConfigured()) {
    fetchUrl = cloudinary.url(storagePublicId, {
      resource_type: resourceType,
      secure: true,
    });
  }

  const response = await fetch(fetchUrl);
  if (!response.ok) {
    const err = new Error(`Unable to fetch file from cloud storage (${response.status})`);
    err.statusCode = 502;
    throw err;
  }

  return Readable.fromWeb(response.body);
}

async function deleteFromStorage({ storageProvider, storagePublicId, resourceType = 'raw' }) {
  if (!storagePublicId) return;

  if (storageProvider === 'local') {
    const safeRelative = path.normalize(storagePublicId).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.join(env.localUploadDir, safeRelative);
    if (fs.existsSync(fullPath)) {
      await fs.promises.unlink(fullPath).catch(() => {});
    }
    return;
  }

  if (!isCloudinaryConfigured()) return;

  try {
    await cloudinary.uploader.destroy(storagePublicId, {
      resource_type: resourceType,
      invalidate: true,
    });
  } catch (err) {
    console.warn(`[Storage] Failed to delete Cloudinary asset ${storagePublicId}:`, err.message);
  }
}

module.exports = {
  uploadBuffer,
  getFileStream,
  deleteFromStorage,
  resolveProvider,
};
