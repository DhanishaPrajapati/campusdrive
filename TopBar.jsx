import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Search, UploadCloud, Building2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function TopBar({ onOpenMenu, onQuickUpload, title }) {
  const { organization, canWrite } = useAuth();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      navigate(`/files?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/files');
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          onClick={onOpenMenu}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {title ? (
          <h1 className="hidden truncate text-base font-semibold text-slate-900 sm:block">
            {title}
          </h1>
        ) : null}

        <form onSubmit={handleSearch} className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search files, tags, or extensions..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/80 py-2 pl-9 pr-4 text-sm text-slate-800 placeholder-slate-400 transition-all focus:border-brand-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/15"
          />
        </form>
      </div>

      <div className="flex items-center gap-2.5">
        {organization && (
          <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 md:inline-flex">
            <Building2 className="h-3.5 w-3.5 text-brand-600" />
            <span className="max-w-[160px] truncate">{organization.name}</span>
          </span>
        )}

        {canWrite && (
          <button
            onClick={onQuickUpload}
            className="btn-primary px-3.5 py-2 text-xs sm:text-sm"
          >
            <UploadCloud className="h-4 w-4" />
            <span className="hidden sm:inline">Upload</span>
          </button>
        )}
      </div>
    </header>
  );
}
