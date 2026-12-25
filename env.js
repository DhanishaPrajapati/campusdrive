const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const MB = 1024 * 1024;

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean),
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'dev_only_campusdrive_jwt_secret_change_in_prod'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  storageProvider: (process.env.STORAGE_PROVIDER || 'cloudinary').toLowerCase(),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folder: process.env.CLOUDINARY_FOLDER || 'campusdrive',
  },
  defaultOrgQuotaBytes: (Number(process.env.DEFAULT_ORG_QUOTA_MB) || 100) * MB,
  maxFileSizeBytes: (Number(process.env.MAX_FILE_SIZE_MB) || 25) * MB,
  localUploadDir: process.env.LOCAL_UPLOAD_DIR || path.resolve(__dirname, '../../uploads'),
  seedDemoPassword: process.env.SEED_DEMO_PASSWORD || 'AbesVault@2026',
};

function isCloudinaryConfigured() {
  return Boolean(
    env.cloudinary.cloudName &&
      env.cloudinary.apiKey &&
      env.cloudinary.apiSecret
  );
}

function validateEnv() {
  const warnings = [];
  const errors = [];

  if (!env.mongodbUri) {
    errors.push('MONGODB_URI is required.');
  }

  if (!env.jwtSecret) {
    errors.push('JWT_SECRET is required in production.');
  } else if (env.isProd && env.jwtSecret.length < 24) {
    errors.push('JWT_SECRET must be at least 24 characters in production.');
  }

  if (env.storageProvider === 'cloudinary' && !isCloudinaryConfigured()) {
    warnings.push(
      'Cloudinary credentials are incomplete. Uploads will fail until CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are set (or set STORAGE_PROVIDER=local for offline dev).'
    );
  }

  return { errors, warnings };
}

module.exports = { env, isCloudinaryConfigured, validateEnv, MB };
