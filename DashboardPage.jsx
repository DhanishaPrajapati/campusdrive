import React, { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Files,
  FolderOpen,
  Users,
  Share2,
  Download,
  History,
  ArrowRight,
  UploadCloud,
  HardDrive,
  Eye,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { api, downloadAuthenticatedFile, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StorageBar } from '../components/common/StorageBar';
import { FileTypeIcon } from '../components/common/FileTypeIcon';
import { CardSkeleton } from '../components/common/LoadingSkeleton';
import { FilePreviewModal } from '../components/files/FilePreviewModal';
import {
  ACTION_LABELS,
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  formatBytes,
  formatRelativeTime,
  getInitials,
} from '../utils/format';

export function DashboardPage() {
  const { user, canWrite, updateOrganizationState } = useAuth();
  const { uploadRefreshSignal, openQuickUpload } = useOutletContext() || {};
  const toast = useToast();

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [previewFile, setPreviewFile] = useState(null);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/dashboard');
      setDashboard(data);
      if (data.organization) updateOrganizationState(data.organization);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load dashboard metrics.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [uploadRefreshSignal]);

  const kpis = dashboard?.kpis;
  const org = dashboard?.organization;

  const pieData = (dashboard?.categoryBreakdown || []).map((c) => ({
    name: CATEGORY_LABELS[c.category] || c.category,
    value: Math.max(c.sizeBytes, 1),
    count: c.count,
    bytes: c.sizeBytes,
    color: CATEGORY_COLORS[c.category] || '#94a3b8',
  }));

  const statCards = [
    {
      label: 'Total Files',
      value: kpis?.totalFiles ?? 0,
      sub: `${kpis?.totalVersions ?? 0} total versions`,
      icon: Files,
      bg: 'bg-brand-50',
      text: 'text-brand-600',
    },
    {
      label: 'Folders',
      value: kpis?.totalFolders ?? 0,
      sub: 'Organized directories',
      icon: FolderOpen,
      bg: 'bg-indigo-50',
      text: 'text-indigo-600',
    },
    {
      label: 'Active Shares',
      value: kpis?.activeShares ?? 0,
      sub: `${kpis?.totalDownloads ?? 0} downloads total`,
      icon: Share2,
      bg: 'bg-emerald-50',
      text: 'text-emerald-600',
    },
    {
      label: 'Team Members',
      value: kpis?.totalMembers ?? 0,
      sub: 'Authorized users',
      icon: Users,
      bg: 'bg-violet-50',
      text: 'text-violet-600',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Greeting Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.name?.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {org?.name ? `${org.name} · ` : ''}Overview of files, storage quota, and team activity.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to="/files" className="btn-secondary">
            <FolderOpen className="h-4 w-4" />
            Open Vault
          </Link>
          {canWrite && (
            <button onClick={openQuickUpload} className="btn-primary">
              <UploadCloud className="h-4 w-4" />
              Upload File
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => <CardSkeleton key={i} />)
          : statCards.map(({ label, value, sub, icon: Icon, bg, text }) => (
              <div key={label} className="card p-5 transition-all hover:shadow-soft">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {label}
                  </span>
                  <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${bg} ${text}`}>
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                </div>
                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
                <p className="mt-1 text-xs text-slate-500">{sub}</p>
              </div>
            ))}
      </div>

      {/* Storage Quota + Upload Activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Upload Trend Chart */}
        <div className="card p-6 lg:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Upload Activity</h2>
              <p className="text-xs text-slate-500">File uploads & revisions over the last 14 days</p>
            </div>
            <span className="badge bg-brand-50 text-brand-700">
              <History className="h-3 w-3" />
              14 Days
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={dashboard?.uploadTrend || []}
                margin={{ top: 6, right: 8, left: -18, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="uploadGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  interval={2}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="uploads"
                  name="Uploads"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  fill="url(#uploadGrad)"
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Storage Quota & Breakdown */}
        <div className="card flex flex-col p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                <HardDrive className="h-4 w-4" />
              </div>
              <h2 className="text-base font-semibold text-slate-900">Storage Quota</h2>
            </div>
            <Link to="/team" className="text-xs font-medium text-brand-600 hover:text-brand-700">
              Manage
            </Link>
          </div>

          {org && (
            <StorageBar
              usedBytes={org.storageUsedBytes}
              quotaBytes={org.storageQuotaBytes}
            />
          )}

          <div className="mt-5 flex-1 border-t border-slate-100 pt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              By File Type
            </p>
            {pieData.length === 0 ? (
              <div className="flex h-36 items-center justify-center text-xs text-slate-400">
                Upload files to view storage breakdown
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <div className="h-32 w-32 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={32}
                        outerRadius={54}
                        paddingAngle={3}
                      >
                        {pieData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(_, __, item) => [
                          `${formatBytes(item.payload.bytes)} (${item.payload.count})`,
                          item.payload.name,
                        ]}
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #e2e8f0',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  {pieData.slice(0, 4).map((item) => (
                    <div key={item.name} className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex min-w-0 items-center gap-1.5 text-slate-600">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="shrink-0 font-medium text-slate-900">
                        {formatBytes(item.bytes)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Files + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Files</h2>
            <Link
              to="/files"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {!dashboard?.recentFiles?.length ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-700">No files uploaded yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Upload your organization’s first document to get started.
              </p>
              {canWrite && (
                <button onClick={openQuickUpload} className="btn-primary mt-4 text-xs">
                  <UploadCloud className="h-4 w-4" />
                  Upload File
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {dashboard.recentFiles.map((file) => (
                <div
                  key={file._id}
                  className="flex items-center justify-between gap-3 px-6 py-3.5 transition-colors hover:bg-slate-50/80"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <FileTypeIcon extension={file.extension} size="sm" />
                    <div className="min-w-0">
                      <button
                        onClick={() => setPreviewFile(file)}
                        className="block max-w-full truncate text-left text-sm font-semibold text-slate-900 hover:text-brand-600"
                      >
                        {file.displayName}
                      </button>
                      <p className="truncate text-xs text-slate-500">
                        v{file.currentVersion} · {formatBytes(file.sizeBytes)} ·{' '}
                        {file.uploadedBy?.name || 'Member'} · {formatRelativeTime(file.updatedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {file.previewable && (
                      <button
                        onClick={() => setPreviewFile(file)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"
                        title="Preview"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      onClick={() =>
                        downloadAuthenticatedFile(`/files/${file._id}/download`, file.displayName)
                      }
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      title="Download"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Activity Feed */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Activity</h2>
            <Link to="/activity" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
              Audit Log
            </Link>
          </div>
          {!dashboard?.recentActivity?.length ? (
            <div className="px-5 py-12 text-center text-xs text-slate-400">
              No activity recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {dashboard.recentActivity.slice(0, 7).map((log) => (
                <div key={log._id} className="flex items-start gap-3 px-5 py-3">
                  <div
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                    style={{ backgroundColor: log.actorId?.avatarColor || '#2563eb' }}
                  >
                    {getInitials(log.actorId?.name || 'U')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-700">
                      <span className="font-semibold text-slate-900">
                        {log.actorId?.name || 'Member'}
                      </span>{' '}
                      <span className="text-slate-500">
                        {ACTION_LABELS[log.action]?.toLowerCase() || log.action}
                      </span>
                    </p>
                    {log.targetName && (
                      <p className="truncate text-xs font-medium text-brand-700">
                        {log.targetName}
                      </p>
                    )}
                    <p className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400">
                      <Clock className="h-3 w-3" />
                      {formatRelativeTime(log.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
    </div>
  );
}
