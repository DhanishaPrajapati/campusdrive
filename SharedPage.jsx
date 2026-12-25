import React, { useEffect, useState } from 'react';
import { Share2, Ban, Clock, Download, Eye, ShieldCheck } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EmptyState } from '../components/common/EmptyState';
import { FileTypeIcon } from '../components/common/FileTypeIcon';
import { SkeletonRow } from '../components/common/LoadingSkeleton';
import { formatBytes, formatDateTime } from '../utils/format';

export function SharedPage() {
  const { canWrite } = useAuth();
  const toast = useToast();
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadShares = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/shares');
      setShares(data.shares || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadShares();
  }, []);

  const handleRevoke = async (share) => {
    try {
      await api.delete(`/shares/${share._id}`);
      toast.success('Share link revoked.');
      loadShares();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Shared Links</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Manage expiring external share links created by members of your organization.
        </p>
      </div>

      {loading ? (
        <div className="card overflow-hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </div>
      ) : shares.length === 0 ? (
        <EmptyState
          icon={Share2}
          title="No share links created yet"
          description="Open any file in My Vault and click Share to generate a secure, expiring link."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">File / Label</th>
                  <th className="px-4 py-3">Permission</th>
                  <th className="px-4 py-3">Downloads</th>
                  <th className="px-4 py-3">Expiration</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shares.map((share) => (
                  <tr key={share._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <FileTypeIcon extension={share.fileId?.extension} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {share.fileId?.displayName || share.label}
                          </p>
                          <p className="text-xs text-slate-500">
                            {share.fileId ? formatBytes(share.fileId.sizeBytes) : 'Removed'} · Token{' '}
                            <span className="font-mono">{share.tokenPreview}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`badge ${
                          share.permission === 'download'
                            ? 'bg-brand-50 text-brand-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {share.permission === 'download' ? (
                          <Download className="h-3 w-3" />
                        ) : (
                          <Eye className="h-3 w-3" />
                        )}
                        {share.permission === 'download' ? 'Download' : 'View Only'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-700">
                      {share.downloadCount}
                      {share.maxDownloads ? ` / ${share.maxDownloads}` : ''}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">
                      {share.expiresAt ? (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {formatDateTime(share.expiresAt)}
                        </span>
                      ) : (
                        'Never'
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {share.isActive ? (
                        <span className="badge bg-emerald-50 text-emerald-700">
                          <ShieldCheck className="h-3 w-3" />
                          Active
                        </span>
                      ) : (
                        <span className="badge bg-slate-100 text-slate-500">
                          {share.isRevoked
                            ? 'Revoked'
                            : share.isExpired
                            ? 'Expired'
                            : share.isLimitReached
                            ? 'Limit hit'
                            : 'Inactive'}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {canWrite && !share.isRevoked && (
                        <button
                          onClick={() => handleRevoke(share)}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
