import React, { useEffect, useState } from 'react';
import { PencilLine } from 'lucide-react';
import { Modal } from '../common/Modal';
import { api, getApiErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export function RenameMoveModal({ file, onClose, onSaved }) {
  const toast = useToast();
  const [displayName, setDisplayName] = useState('');
  const [folderId, setFolderId] = useState('');
  const [tags, setTags] = useState('');
  const [description, setDescription] = useState('');
  const [folders, setFolders] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) return;
    setDisplayName(file.displayName || '');
    setFolderId(file.folderId?._id || file.folderId || '');
    setTags((file.tags || []).join(', '));
    setDescription(file.description || '');
    setError('');
    api
      .get('/folders?all=true')
      .then(({ data }) => setFolders(data.folders || []))
      .catch(() => setFolders([]));
  }, [file]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setError('File name is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { data } = await api.patch(`/files/${file._id}`, {
        displayName: displayName.trim(),
        folderId: folderId || null,
        tags: tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 10),
        description: description.trim(),
      });
      toast.success('File details updated.');
      onSaved?.(data.file);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(file)}
      onClose={onClose}
      title="Edit File Details"
      subtitle="Rename, move to another folder, or update tags"
      maxWidth="max-w-md"
      footer={
        <>
          <button onClick={onClose} className="btn-secondary" disabled={saving}>
            Cancel
          </button>
          <button onClick={handleSubmit} className="btn-primary" disabled={saving}>
            <PencilLine className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">Display Name</label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="input-field"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">Folder</label>
          <select
            value={folderId}
            onChange={(e) => setFolderId(e.target.value)}
            className="input-field py-2"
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
            placeholder="hackathon, syllabus, v2"
            className="input-field"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="input-field resize-none"
          />
        </div>
      </form>
    </Modal>
  );
}
