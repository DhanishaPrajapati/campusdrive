import React, { useEffect, useState } from 'react';
import { Download, Loader2, FileQuestion, AlertCircle } from 'lucide-react';
import { Modal } from '../common/Modal';
import { FileTypeIcon } from '../common/FileTypeIcon';
import { downloadAuthenticatedFile, fetchAuthenticatedBlobUrl, getApiErrorMessage } from '../../api/client';
import { formatBytes, formatDateTime } from '../../utils/format';

export function FilePreviewModal({ file, onClose }) {
  const [loading, setLoading] = useState(false);
  const [blobUrl, setBlobUrl] = useState(null);
  const [textContent, setTextContent] = useState('');
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl = null;

    if (!file) {
      setBlobUrl(null);
      setTextContent('');
      setError('');
      return undefined;
    }

    if (!file.previewable) {
      setLoading(false);
      setBlobUrl(null);
      setTextContent('');
      setError('');
      return undefined;
    }

    setLoading(true);
    setError('');
    fetchAuthenticatedBlobUrl(`/files/${file._id}/preview`)
      .then(async ({ blobUrl: url, blob }) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        if (file.previewMode === 'text') {
          const text = await blob.text();
          if (active) setTextContent(text.slice(0, 200000));
        } else {
          setBlobUrl(url);
        }
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, 'Could not load preview.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [file]);

  const handleDownload = async () => {
    if (!file) return;
    setDownloading(true);
    try {
      await downloadAuthenticatedFile(`/files/${file._id}/download`, file.displayName);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Modal
      open={Boolean(file)}
      onClose={onClose}
      title={file?.displayName || 'Preview'}
      subtitle={
        file
          ? `v${file.currentVersion} · ${formatBytes(file.sizeBytes)} · Updated ${formatDateTime(file.updatedAt)}`
          : undefined
      }
      maxWidth="max-w-4xl"
      footer={
        <>
          <button onClick={onClose} className="btn-secondary">
            Close
          </button>
          <button onClick={handleDownload} className="btn-primary" disabled={downloading}>
            <Download className="h-4 w-4" />
            {downloading ? 'Downloading...' : 'Download File'}
          </button>
        </>
      }
    >
      {!file ? null : !file.previewable ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 py-14 text-center">
          <FileTypeIcon extension={file.extension} size="lg" className="mb-4" />
          <h3 className="text-base font-semibold text-slate-900">
            Inline preview isn’t available for .{file.extension?.toUpperCase()} files
          </h3>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Download this file to open it in its native application on your device.
          </p>
          <button onClick={handleDownload} className="btn-primary mt-5" disabled={downloading}>
            <Download className="h-4 w-4" />
            Download ({formatBytes(file.sizeBytes)})
          </button>
        </div>
      ) : loading ? (
        <div className="flex h-80 flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
          <p className="text-sm">Loading secure preview...</p>
        </div>
      ) : error ? (
        <div className="flex h-64 flex-col items-center justify-center gap-2 text-center text-rose-600">
          <AlertCircle className="h-8 w-8" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      ) : file.previewMode === 'image' && blobUrl ? (
        <div className="flex max-h-[65vh] items-center justify-center overflow-auto rounded-xl bg-slate-100/80 p-4">
          <img
            src={blobUrl}
            alt={file.displayName}
            className="max-h-[60vh] max-w-full rounded-lg object-contain shadow-sm"
          />
        </div>
      ) : file.previewMode === 'pdf' && blobUrl ? (
        <iframe
          src={blobUrl}
          title={file.displayName}
          className="h-[65vh] w-full rounded-xl border border-slate-200 bg-slate-100"
        />
      ) : file.previewMode === 'text' ? (
        <pre className="max-h-[65vh] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 whitespace-pre-wrap">
          {textContent || '(Empty text file)'}
        </pre>
      ) : (
        <div className="flex h-60 flex-col items-center justify-center text-slate-400">
          <FileQuestion className="mb-2 h-8 w-8" />
          <p className="text-sm">Unable to render preview.</p>
        </div>
      )}
    </Modal>
  );
}
