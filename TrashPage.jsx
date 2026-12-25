import React, { useEffect, useState } from 'react';
import { Trash2, RotateCcw, AlertTriangle } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EmptyState } from '../components/common/EmptyState';
import { FileTypeIcon } from '../components/common/FileTypeIcon';
import { SkeletonRow } from '../components/common/LoadingSkeleton';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { formatBytes, formatDateTime } from '../utils/format';

export function TrashPage() {
  const { canWrite, updateOrganizationState } = useAuth();
  const toast = useToast();

  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadTrash = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/files', { params: { trash: 'true', limit: 100 } });
      setFiles(data.files || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrash();
  }, []);

  const handleRestore = async (file) => {
    try {
      const { data } = await api.post(`/files/${file._id}/restore`);
      toast.success(data.message || 'File restored.');
      loadTrash();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handlePermanentDelete = async () => {
    if (!target) return;
    setDeleting(true);
    try {
      const { data } = await api.delete(`/files/${target._id}/permanent`);
      if (data.organization) updateOrganizationState(data.organization);
      toast.success(data.message || 'File permanently deleted.');
      setTarget(null);
      loadTrash();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Trash</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Restore accidentally deleted files or permanently remove them to reclaim organization storage quota.
        </p>
      </div>

      {files.length > 0 && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs font-medium text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Items in Trash still count toward your storage quota until permanently deleted (including all stored versions).
          </span>
        </div>
      )}

      {loading ? (
        <div className="card overflow-hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </div>
      ) : files.length === 0 ? (
        <EmptyState
          icon={Trash2}
          title="Trash is empty"
          description="Deleted files from your organization will appear here so you can restore them anytime."
        />
      ) : (
        <div className="card divide-y divide-slate-100 overflow-hidden">
          {files.map((file) => (
            <div
              key={file._id}
              className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50/60"
            >
              <div className="flex min-w-0 items-center gap-3">
                <FileTypeIcon extension={file.extension} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {file.displayName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatBytes(file.totalVersionBytes || file.sizeBytes)} total ({file.versionCount} version{file.versionCount === 1 ? '' : 's'}) · Deleted {formatDateTime(file.deletedAt)}
                  </p>
                </div>
              </div>

              {canWrite && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleRestore(file)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore
                  </button>
                  <button
                    onClick={() => setTarget(file)}
                    className="btn-danger px-3 py-1.5 text-xs"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Forever
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        onConfirm={handlePermanentDelete}
        loading={deleting}
        danger
        title="Permanently Delete File?"
        message={`This will permanently erase "${target?.displayName}" and all ${target?.versionCount || 1} stored version(s) from cloud storage, reclaiming ${formatBytes(target?.totalVersionBytes || target?.sizeBytes || 0)}. This action cannot be undone.`}
        confirmLabel="Delete Permanently"
      />
    </div>
  );
}
