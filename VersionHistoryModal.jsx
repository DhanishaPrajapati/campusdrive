import React, { useEffect, useRef, useState } from 'react';
import {
  History,
  UploadCloud,
  Download,
  RotateCcw,
  Loader2,
  CheckCircle2,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { api, downloadAuthenticatedFile, getApiErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ALLOWED_ACCEPT_ATTR, formatBytes, formatDateTime, getInitials } from '../../utils/format';

export function VersionHistoryModal({ file, onClose, onUpdated }) {
  const { canWrite, updateOrganizationState } = useAuth();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [newFile, setNewFile] = useState(null);
  const [changeNote, setChangeNote] = useState('');
  const [uploading, setUploading] = useState(false);
  const [restoringId, setRestoringId] = useState(null);
  const [error, setError] = useState('');

  const loadVersions = async () => {
    if (!file) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/files/${file._id}/versions`);
      setVersions(data.versions || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load version history.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (file) {
      setNewFile(null);
      setChangeNote('');
      loadVersions();
    }
  }, [file]);

  const handleUploadVersion = async (e) => {
    e.preventDefault();
    if (!newFile || !file) return;

    const formData = new FormData();
    formData.append('file', newFile);
    formData.append('changeNote', changeNote.trim() || 'Uploaded updated version');

    setUploading(true);
    setError('');
    try {
      const { data } = await api.post(`/files/${file._id}/versions`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (data.organization) updateOrganizationState(data.organization);
      toast.success(data.message || 'New version uploaded.');
      setNewFile(null);
      setChangeNote('');
      await loadVersions();
      onUpdated?.(data.file);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to upload version.'));
    } finally {
      setUploading(false);
    }
  };

  const handleRestore = async (version) => {
    if (!file) return;
    setRestoringId(version._id);
    setError('');
    try {
      const { data } = await api.post(`/files/${file._id}/versions/${version._id}/restore`);
      toast.success(data.message || `Restored v${version.versionNumber}.`);
      await loadVersions();
      onUpdated?.(data.file);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not restore version.'));
    } finally {
      setRestoringId(null);
    }
  };

  const handleDownloadVersion = async (version) => {
    if (!file) return;
    try {
      await downloadAuthenticatedFile(
        `/files/${file._id}/versions/${version._id}/download`,
        `v${version.versionNumber}_${file.displayName}`
      );
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Download failed.'));
    }
  };

  return (
    <Modal
      open={Boolean(file)}
      onClose={onClose}
      title="Version History"
      subtitle={file ? `${file.displayName} · ${versions.length} version(s)` : undefined}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5">
        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Upload New Version */}
        {canWrite && (
          <form
            onSubmit={handleUploadVersion}
            className="rounded-xl border border-brand-100 bg-brand-50/50 p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <UploadCloud className="h-4.5 w-4.5 text-brand-600" />
              Upload New Version
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                ref={fileInputRef}
                type="file"
                accept={ALLOWED_ACCEPT_ATTR}
                onChange={(e) => setNewFile(e.target.files?.[0] || null)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-secondary justify-start truncate text-xs sm:max-w-[230px]"
              >
                <UploadCloud className="h-4 w-4 shrink-0 text-slate-500" />
                <span className="truncate">{newFile ? newFile.name : 'Choose updated file...'}</span>
              </button>
              <input
                type="text"
                value={changeNote}
                onChange={(e) => setChangeNote(e.target.value)}
                placeholder="What changed in this version?"
                className="input-field flex-1 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={!newFile || uploading}
                className="btn-primary shrink-0 px-4 py-2 text-xs"
              >
                {uploading ? 'Uploading...' : 'Save Version'}
              </button>
            </div>
          </form>
        )}

        {/* Timeline */}
        {loading ? (
          <div className="flex items-center justify-center py-10 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600" />
            Loading version timeline...
          </div>
        ) : versions.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            <History className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            No versions found.
          </div>
        ) : (
          <div className="relative space-y-3 pl-5 before:absolute before:left-[9px] before:top-3 before:bottom-3 before:w-px before:bg-slate-200">
            {versions.map((v) => (
              <div
                key={v._id}
                className={`relative rounded-xl border p-4 transition-colors ${
                  v.isCurrent
                    ? 'border-brand-200 bg-white shadow-sm'
                    : 'border-slate-200/80 bg-slate-50/50 hover:bg-white'
                }`}
              >
                <span
                  className={`absolute -left-[20px] top-5 h-3 w-3 rounded-full border-2 border-white ${
                    v.isCurrent ? 'bg-brand-600 ring-2 ring-brand-100' : 'bg-slate-300'
                  }`}
                />

                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-md bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
                        v{v.versionNumber}
                      </span>
                      {v.isCurrent && (
                        <span className="badge bg-emerald-50 text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Current
                        </span>
                      )}
                      {v.restoredFromVersion && (
                        <span className="badge bg-amber-50 text-amber-700">
                          Restored from v{v.restoredFromVersion}
                        </span>
                      )}
                      <span className="text-xs font-medium text-slate-500">
                        {formatBytes(v.sizeBytes)} · .{v.extension?.toUpperCase()}
                      </span>
                    </div>

                    <p className="mt-1.5 text-sm font-medium text-slate-800">
                      {v.changeNote || 'Uploaded version'}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold text-white"
                          style={{ backgroundColor: v.uploadedBy?.avatarColor || '#2563eb' }}
                        >
                          {getInitials(v.uploadedBy?.name || 'User')}
                        </span>
                        {v.uploadedBy?.name || 'Unknown'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {formatDateTime(v.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      onClick={() => handleDownloadVersion(v)}
                      className="btn-secondary px-2.5 py-1.5 text-xs"
                      title={`Download v${v.versionNumber}`}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                    {canWrite && !v.isCurrent && (
                      <button
                        onClick={() => handleRestore(v)}
                        disabled={restoringId === v._id}
                        className="btn-ghost px-2.5 py-1.5 text-xs text-brand-700 hover:bg-brand-50"
                        title={`Restore v${v.versionNumber} as current`}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {restoringId === v._id ? '...' : 'Restore'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
