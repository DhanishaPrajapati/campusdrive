export function formatBytes(bytes = 0) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeTime(dateStr) {
  if (!dateStr) return '—';
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return 'Just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(dateStr);
}

export function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'U';
}

export const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'xlsx', 'pptx', 'jpg', 'jpeg', 'png', 'txt', 'zip'];

export const ALLOWED_ACCEPT_ATTR = '.pdf,.docx,.xlsx,.pptx,.jpg,.jpeg,.png,.txt,.zip';

export const CATEGORY_LABELS = {
  document: 'Documents',
  spreadsheet: 'Spreadsheets',
  presentation: 'Presentations',
  image: 'Images',
  text: 'Text Notes',
  archive: 'Archives',
  other: 'Other',
};

export const CATEGORY_COLORS = {
  document: '#2563eb',
  spreadsheet: '#059669',
  presentation: '#ea580c',
  image: '#7c3aed',
  text: '#475569',
  archive: '#d97706',
  other: '#94a3b8',
};

export const ACTION_LABELS = {
  USER_REGISTERED: 'Joined Workspace',
  USER_LOGIN: 'Signed In',
  USER_ROLE_UPDATED: 'Role Updated',
  USER_REMOVED: 'Member Removed',
  ORG_SETTINGS_UPDATED: 'Settings Updated',
  FOLDER_CREATED: 'Created Folder',
  FOLDER_RENAMED: 'Updated Folder',
  FOLDER_DELETED: 'Deleted Folder',
  FILE_UPLOADED: 'Uploaded File',
  FILE_DOWNLOADED: 'Downloaded File',
  FILE_PREVIEWED: 'Previewed File',
  FILE_RENAMED: 'Renamed File',
  FILE_MOVED: 'Moved File',
  FILE_STARRED: 'Starred File',
  FILE_TRASHED: 'Moved to Trash',
  FILE_RESTORED: 'Restored File',
  FILE_DELETED_PERMANENT: 'Deleted Permanently',
  VERSION_UPLOADED: 'New Version',
  VERSION_DOWNLOADED: 'Downloaded Version',
  VERSION_RESTORED: 'Restored Version',
  SHARE_CREATED: 'Created Share Link',
  SHARE_REVOKED: 'Revoked Share Link',
  SHARE_ACCESSED: 'Share Accessed',
};

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'download';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function extractFilenameFromDisposition(header, fallback) {
  if (!header) return fallback;
  const utf8Match = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      return utf8Match[1];
    }
  }
  const plainMatch = header.match(/filename="([^"]+)"/i);
  return plainMatch?.[1] || fallback;
}
