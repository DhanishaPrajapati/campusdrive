import React, { useEffect, useState } from 'react';
import { FolderPlus } from 'lucide-react';
import { Modal } from '../common/Modal';
import { api, getApiErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';

const COLORS = ['#2563eb', '#4f46e5', '#0284c7', '#0d9488', '#059669', '#d97706', '#7c3aed', '#e11d48'];

export function NewFolderModal({ open, onClose, parentId = null, folder = null, onSaved }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#2563eb');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(folder?.name || '');
    setDescription(folder?.description || '');
    setColor(folder?.color || '#2563eb');
    setError('');
  }, [open, folder]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Folder name is required.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      if (folder) {
        const { data } = await api.patch(`/folders/${folder._id}`, {
          name: name.trim(),
          description: description.trim(),
          color,
        });
        toast.success('Folder updated.');
        onSaved?.(data.folder);
      } else {
        const { data } = await api.post('/folders', {
          name: name.trim(),
          description: description.trim(),
          color,
          parentId: parentId || null,
        });
        toast.success(`Folder "${data.folder.name}" created.`);
        onSaved?.(data.folder);
      }
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={folder ? 'Edit Folder' : 'New Folder'}
      subtitle={folder ? 'Update folder details' : 'Organize your organization’s documents'}
      maxWidth="max-w-md"
      footer={
        <>
          <button onClick={onClose} className="btn-secondary" disabled={saving}>
            Cancel
          </button>
          <button onClick={handleSubmit} className="btn-primary" disabled={saving}>
            <FolderPlus className="h-4 w-4" />
            {saving ? 'Saving...' : folder ? 'Save Changes' : 'Create Folder'}
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">Folder Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Sprint Reports, Event Posters"
            className="input-field"
            autoFocus
            maxLength={80}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Description <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What goes in this folder?"
            className="input-field"
            maxLength={200}
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-semibold text-slate-700">Folder Color</label>
          <div className="flex flex-wrap gap-2.5">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`h-7 w-7 rounded-full transition-transform ${
                  color === c ? 'scale-110 ring-2 ring-slate-900 ring-offset-2' : 'hover:scale-105'
                }`}
                style={{ backgroundColor: c }}
                aria-label={`Select color ${c}`}
              />
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}
