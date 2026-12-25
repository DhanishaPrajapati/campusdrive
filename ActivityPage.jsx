import React, { useEffect, useState } from 'react';
import { Activity, Clock, Filter } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { EmptyState } from '../components/common/EmptyState';
import { SkeletonRow } from '../components/common/LoadingSkeleton';
import { ACTION_LABELS, formatDateTime, getInitials } from '../utils/format';

export function ActivityPage() {
  const toast = useToast();
  const [logs, setLogs] = useState([]);
  const [actionFilter, setActionFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get('/dashboard/activity', { params: { action: actionFilter, limit: 60 } })
      .then(({ data }) => setLogs(data.logs || []))
      .catch((err) => toast.error(getApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [actionFilter]);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Activity Audit Log</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Immutable trail of uploads, downloads, versions, sharing, and administrative actions.
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
          <Filter className="h-3.5 w-3.5 text-slate-400" />
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="all">All Events</option>
            {Object.entries(ACTION_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="card overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </div>
      ) : logs.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No matching activity"
          description="Events performed within your organization will appear here."
        />
      ) : (
        <div className="card divide-y divide-slate-100 overflow-hidden">
          {logs.map((log) => (
            <div key={log._id} className="flex items-start justify-between gap-4 px-5 py-4 hover:bg-slate-50/70">
              <div className="flex min-w-0 items-start gap-3">
                <div
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                  style={{ backgroundColor: log.actorId?.avatarColor || '#2563eb' }}
                >
                  {getInitials(log.actorId?.name || 'U')}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {log.actorId?.name || 'Member'}
                    </span>
                    <span className="badge bg-slate-100 text-slate-600 text-[10px]">
                      {ACTION_LABELS[log.action] || log.action}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {log.details || log.targetName}
                  </p>
                </div>
              </div>

              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-400">
                <Clock className="h-3 w-3" />
                {formatDateTime(log.createdAt)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
