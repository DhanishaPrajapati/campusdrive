import React, { useEffect, useRef, useState } from 'react';
import { UploadCloud, X, AlertCircle, CheckCircle2, Folder } from 'lucide-react';
import { Modal } from '../common/Modal';
import { FileTypeIcon } from '../common/FileTypeIcon';
import { api, getApiErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ALLOWED_ACCEPT_ATTR, ALLOWED_EXTENSIONS, formatBytes } from '../../utils/format';

export function UploadModal({ open, onClose, initialFolderId = null, onUploaded }) {
  const { organization, updateOrganizationState } = useAuth();
  const toast = useToast();
  const inputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [folders, setFolders] = useState([]);
  const [folderId, setFolderId] = useState(initialFolderId || '');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [changeNote, setChangeNote] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setFolderId(initialFolderId || '');
    setSelectedFile(null);
    setDescription('');
    setTags('');
    setChangeNote('');
    setProgress(0);
    setError('');
    api
      .get('/folders?all=true')
      .then(({ data }) => setFolders(data.folders || []))
      .catch(() => setFolders([]));
  }, [open, initialFolderId]);

  const availableBytes = organization
    ? Math.max(0, organization.storageQuotaBytes - organization.storageUsedBytes)
    : Infinity;
  const maxFileBytes = organization?.maxFileSizeBytes || 25 * 1024 * 1024;

  const pickFile = (file) => {
    setError('');
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setError(`Unsupported type ".${ext}". Allowed: PDF, DOCX, XLSX, PPTX, JPG, PNG, TXT, ZIP.`);
      return;
    }
    if (file.size === 0) {
      setError('Cannot upload an empty (0-byte) file.');
      return;
    }
    if (file.size > maxFileBytes) {
      setError(`File exceeds the ${formatBytes(maxFileBytes)} per-file limit.`);
      return;
    }
    if (file.size > availableBytes) {
      setError(
        `Insufficient storage quota. Need ${formatBytes(file.size)}, but only ${formatBytes(availableBytes)} is available.`
      );
      return;
    }
    setSelectedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    pickFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please choose a file to upload.');
      return;
    }

    const formData = new FormData();
    formData.append('file', selectedFile);
    if (folderId) formData.append('folderId', folderId);
    if (description.trim()) formData.append('description', description.trim());
    if (tags.trim()) formData.append('tags', tags.trim());
    if (changeNote.trim()) formData.append('changeNote', changeNote.trim());

    setUploading(true);
    setProgress(0);
    setError('');

    try {
      const { data } = await api.post('/files/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        },
      });
      if (data.organization) updateOrganizationState(data.organization);
      toast.success(data.message || 'File uploaded successfully.');
      onUploaded?.(data.file);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Upload failed.'));
    } finally {
      setUploading(false);
    }
  };

  const ext = selectedFile?.name.split('.').pop()?.toLowerCase() || '';

  return (
    <Modal
      open={open}
      onClose={uploading ? undefined : onClose}
      title="Upload File"
      subtitle={
        organization
          ? `${organization.name} · ${formatBytes(availableBytes)} available`
          : undefined
      }
      maxWidth="max-w-xl"
      footer={
        <>
          <button onClick={onClose} className="btn-secondary" disabled={uploading}>
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            className="btn-primary"
            disabled={uploading || !selectedFile}
          >
            {uploading ? `Uploading ${progress}%...` : 'Upload to Vault'}
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => !uploading && inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-all ${
            dragOver
              ? 'border-brand-500 bg-brand-50/70'
              : selectedFile
              ? 'border-emerald-300 bg-emerald-50/30'
              : 'border-slate-200 bg-slate-50/60 hover:border-brand-300 hover:bg-brand-50/30'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept={ALLOWED_ACCEPT_ATTR}
            onChange={(e) => pickFile(e.target.files?.[0])}
            className="hidden"
          />

          {selectedFile ? (
            <div className="flex w-full items-center gap-3.5 rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-sm">
              <FileTypeIcon extension={ext} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {selectedFile.name}
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  {formatBytes(selectedFile.size)} · Ready to upload
                </p>
              </div>
              {!uploading && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFile(null);
                  }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200/80">
                <UploadCloud className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                Drop your file here, or <span className="text-brand-600">browse</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                PDF, DOCX, XLSX, PPTX, JPG, PNG, TXT, ZIP · Max {formatBytes(maxFileBytes)}
              </p>
            </>
          )}
        </div>

        {/* Upload progress */}
        {uploading && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-medium text-slate-600">
              <span>Encrypting & uploading to cloud storage...</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-brand-600 transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Folder className="h-3.5 w-3.5 text-slate-400" />
              Destination Folder
            </label>
            <select
              value={folderId}
              onChange={(e) => setFolderId(e.target.value)}
              className="input-field py-2"
              disabled={uploading}
            >
              <option value="">Root (My Vault)</option>
              {folders.map((f) => (
                <option key={f._id} value={f._id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Tags <span className="font-normal text-slate-400">(comma-separated)</span>
            </label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="e.g. hackathon, 2026, slides"
              className="input-field py-2"
              disabled={uploading}
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Description <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief note about what this document contains..."
            className="input-field resize-none py-2"
            disabled={uploading}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Version 1 Note <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            type="text"
            value={changeNote}
            onChange={(e) => setChangeNote(e.target.value)}
            placeholder="Initial upload"
            className="input-field py-2"
            disabled={uploading}
          />
        </div>
      </form>
    </Modal>
  );
}
