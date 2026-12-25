const crypto = require('crypto');

function slugify(text = '') {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function formatBytes(bytes = 0) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function sha256(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function generateShareToken() {
  return crypto.randomBytes(24).toString('base64url');
}

const AVATAR_COLORS = [
  '#2563eb',
  '#4f46e5',
  '#0284c7',
  '#0d9488',
  '#7c3aed',
  '#db2777',
  '#ea580c',
  '#059669',
];

function pickAvatarColor(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function escapeRegex(str = '') {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  slugify,
  formatBytes,
  sha256,
  generateShareToken,
  pickAvatarColor,
  escapeRegex,
};
