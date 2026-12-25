import React, { useEffect, useState } from 'react';
import { Link2, Copy, Check, ShieldCheck, AlertCircle } from 'lucide-react';
import { Modal } from '../common/Modal';
import { api, getApiErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export function ShareModal({ file, onClose, onCreated }) {
  const toast = useToast();
  const [label, setLabel] = useState('');
  const [permission, setPermission] = useState('download');
  const [expiresInDays, setExpiresInDays] = useState('7');
  const [maxDownloads, setMaxDownloads] = useState('');
  const [creating, setCreating] = useState(false);
  const [createdUrl, setCreatedUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (file) {
      setLabel(file.displayName);
      setPermission('download');
      setExpiresInDays('7');
      setMaxDownloads('');
      setCreatedUrl('');
      setCopied(false);
      setError('');
    }
  }, [file]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!file) return;
    setCreating(true);
    setError('');
    try {
      const { data } = await api.post(`/shares/file/${file._id}`, {
        label: label.trim() || file.displayName,
        permission,
        expiresInDays: expiresInDays === 'never' ? null : Number(expiresInDays),
        maxDownloads: maxDownloads ? Number(maxDownloads) : null,
      });
      const fullUrl = `${window.location.origin}/share/${data.token}`;
      setCreatedUrl(fullUrl);
      toast.success('Secure share link created.');
      onCreated?.(data.share);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(createdUrl);
      setCopied(true);
      toast.success('Link copied to clipboard.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Please select and copy the link manually.');
    }
  };

  return (
    <Modal
      open={Boolean(file)}
      onClose={onClose}
      title="Share File"
      subtitle={file?.displayName}
      maxWidth="max-w-md"
    >
      {createdUrl ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <p>
              Your secure link is ready! Save it now — for security, we only store a cryptographic hash of this token.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={createdUrl}
              className="input-field bg-slate-50 font-mono text-xs"
            />
            <button onClick={handleCopy} className="btn-primary shrink-0 px-3.5">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div className="flex justify-end pt-2">
            <button onClick={onClose} className="btn-secondary">
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleCreate} className="space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Link Label</label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="input-field"
              placeholder="e.g. Faculty Review Link"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Permission</label>
              <select
                value={permission}
                onChange={(e) => setPermission(e.target.value)}
                className="input-field py-2"
              >
                <option value="download">View & Download</option>
                <option value="view">View Only</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Expiration</label>
              <select
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(e.target.value)}
                className="input-field py-2"
              >
                <option value="1">1 Day</option>
                <option value="7">7 Days</option>
                <option value="30">30 Days</option>
                <option value="90">90 Days</option>
                <option value="never">Never expires</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Download Limit <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              type="number"
              min="1"
              max="10000"
              value={maxDownloads}
              onChange={(e) => setMaxDownloads(e.target.value)}
              placeholder="Unlimited"
              className="input-field py-2"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={creating} className="btn-primary">
              <Link2 className="h-4 w-4" />
              {creating ? 'Generating...' : 'Generate Link'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
