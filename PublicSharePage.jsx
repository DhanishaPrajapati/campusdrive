import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { HardDrive, Download, ShieldCheck, AlertCircle, Loader2, Clock, Eye } from 'lucide-react';
import { API_BASE_URL, api, getApiErrorMessage } from '../api/client';
import { FileTypeIcon } from '../components/common/FileTypeIcon';
import { formatBytes, formatDateTime } from '../utils/format';

export function PublicSharePage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [textPreview, setTextPreview] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .get(`/shares/public/${token}`)
      .then(async ({ data: res }) => {
        setData(res);
        if (res.file?.previewMode === 'text') {
          try {
            const textRes = await fetch(`${API_BASE_URL}/shares/public/${token}/preview`);
            if (textRes.ok) setTextPreview(await textRes.text());
          } catch {
            // non-fatal
          }
        }
      })
      .catch((err) => setError(getApiErrorMessage(err, 'This share link is unavailable.')))
      .finally(() => setLoading(false));
  }, [token]);

  const previewUrl = `${API_BASE_URL}/shares/public/${token}/preview`;
  const downloadUrl = `${API_BASE_URL}/shares/public/${token}/download`;

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
              <HardDrive className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">CampusDrive</p>
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Secure Shared File
              </p>
            </div>
          </Link>
          <span className="badge bg-emerald-50 text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Token Verified
          </span>
        </div>

        {loading ? (
          <div className="card flex flex-col items-center justify-center py-20 text-slate-500">
            <Loader2 className="mb-3 h-7 w-7 animate-spin text-brand-600" />
            <p className="text-sm">Verifying secure share link...</p>
          </div>
        ) : error ? (
          <div className="card flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h1 className="text-lg font-bold text-slate-900">Link Unavailable</h1>
            <p className="mt-1.5 max-w-sm text-sm text-slate-500">{error}</p>
            <Link to="/" className="btn-secondary mt-6">
              Go to CampusDrive
            </Link>
          </div>
        ) : (
          <div className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-6">
              <div className="flex min-w-0 items-center gap-3.5">
                <FileTypeIcon extension={data.file.extension} size="lg" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">
                    Shared by {data.organization.name}
                  </p>
                  <h1 className="truncate text-xl font-bold text-slate-900">
                    {data.file.displayName}
                  </h1>
                  <p className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span>{formatBytes(data.file.sizeBytes)}</span>
                    <span>v{data.file.currentVersion}</span>
                    {data.share.expiresAt && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Expires {formatDateTime(data.share.expiresAt)}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {data.share.permission === 'download' ? (
                <a href={downloadUrl} className="btn-primary shrink-0">
                  <Download className="h-4 w-4" />
                  Download
                </a>
              ) : (
                <span className="badge bg-amber-50 px-3 py-1.5 text-amber-700">
                  <Eye className="h-3.5 w-3.5" />
                  View Only
                </span>
              )}
            </div>

            <div className="bg-slate-50/70 p-6">
              {data.file.previewMode === 'image' ? (
                <div className="flex justify-center">
                  <img
                    src={previewUrl}
                    alt={data.file.displayName}
                    className="max-h-[60vh] rounded-xl object-contain shadow-sm"
                  />
                </div>
              ) : data.file.previewMode === 'pdf' ? (
                <iframe
                  src={previewUrl}
                  title={data.file.displayName}
                  className="h-[60vh] w-full rounded-xl border border-slate-200 bg-white"
                />
              ) : data.file.previewMode === 'text' ? (
                <pre className="max-h-[60vh] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs text-slate-100 whitespace-pre-wrap">
                  {textPreview || '(Empty file)'}
                </pre>
              ) : (
                <div className="py-12 text-center text-sm text-slate-500">
                  Inline preview isn’t supported for .{data.file.extension?.toUpperCase()} files.
                  {data.share.permission === 'download' && ' Use the Download button above to save it.'}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
