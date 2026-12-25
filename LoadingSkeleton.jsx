import React from 'react';

export function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 border-b border-slate-100 px-5 py-3.5 animate-pulse">
      <div className="h-9 w-9 rounded-lg bg-slate-200/80" />
      <div className="flex-1 space-y-2">
        <div className="h-3.5 w-48 rounded bg-slate-200/80" />
        <div className="h-2.5 w-28 rounded bg-slate-100" />
      </div>
      <div className="hidden h-3 w-16 rounded bg-slate-100 sm:block" />
      <div className="hidden h-3 w-24 rounded bg-slate-100 md:block" />
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="card p-5 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-3 w-24 rounded bg-slate-200/80" />
        <div className="h-9 w-9 rounded-xl bg-slate-100" />
      </div>
      <div className="mt-4 h-7 w-20 rounded bg-slate-200/80" />
      <div className="mt-2 h-3 w-32 rounded bg-slate-100" />
    </div>
  );
}
