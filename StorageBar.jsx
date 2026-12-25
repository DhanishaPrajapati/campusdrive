import React from 'react';
import { formatBytes } from '../../utils/format';

export function StorageBar({ usedBytes = 0, quotaBytes = 100 * 1024 * 1024, compact = false }) {
  const percent = quotaBytes > 0 ? Math.min(100, Math.round((usedBytes / quotaBytes) * 1000) / 10) : 0;
  const available = Math.max(0, quotaBytes - usedBytes);

  const barColor =
    percent >= 90
      ? 'bg-rose-500'
      : percent >= 75
      ? 'bg-amber-500'
      : 'bg-brand-600';

  if (compact) {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-700">{percent}% used</span>
          <span className="text-slate-500">{formatBytes(quotaBytes)}</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
          <div
            className={`h-full rounded-full transition-all duration-500 ${barColor}`}
            style={{ width: `${Math.max(percent > 0 ? 3 : 0, percent)}%` }}
          />
        </div>
        <p className="text-[11px] text-slate-500">
          {formatBytes(usedBytes)} used · {formatBytes(available)} free
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <span className="text-2xl font-bold tracking-tight text-slate-900">
            {formatBytes(usedBytes)}
          </span>
          <span className="ml-1.5 text-sm text-slate-500">
            of {formatBytes(quotaBytes)} used
          </span>
        </div>
        <span
          className={`badge font-semibold ${
            percent >= 90
              ? 'bg-rose-50 text-rose-700'
              : percent >= 75
              ? 'bg-amber-50 text-amber-700'
              : 'bg-brand-50 text-brand-700'
          }`}
        >
          {percent}%
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${Math.max(percent > 0 ? 2 : 0, percent)}%` }}
        />
      </div>
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>Available: <strong className="font-medium text-slate-700">{formatBytes(available)}</strong></span>
        <span>Total quota: <strong className="font-medium text-slate-700">{formatBytes(quotaBytes)}</strong></span>
      </div>
    </div>
  );
}
