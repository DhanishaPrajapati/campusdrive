import React from 'react';
import {
  FileText,
  FileSpreadsheet,
  Presentation,
  Image as ImageIcon,
  FileArchive,
  FileCode2,
  File as FileGeneric,
} from 'lucide-react';

const TYPE_STYLES = {
  pdf: { icon: FileText, bg: 'bg-rose-50', text: 'text-rose-600', label: 'PDF' },
  docx: { icon: FileText, bg: 'bg-blue-50', text: 'text-blue-600', label: 'DOCX' },
  xlsx: { icon: FileSpreadsheet, bg: 'bg-emerald-50', text: 'text-emerald-600', label: 'XLSX' },
  pptx: { icon: Presentation, bg: 'bg-orange-50', text: 'text-orange-600', label: 'PPTX' },
  jpg: { icon: ImageIcon, bg: 'bg-violet-50', text: 'text-violet-600', label: 'JPG' },
  jpeg: { icon: ImageIcon, bg: 'bg-violet-50', text: 'text-violet-600', label: 'JPEG' },
  png: { icon: ImageIcon, bg: 'bg-purple-50', text: 'text-purple-600', label: 'PNG' },
  txt: { icon: FileCode2, bg: 'bg-slate-100', text: 'text-slate-600', label: 'TXT' },
  zip: { icon: FileArchive, bg: 'bg-amber-50', text: 'text-amber-600', label: 'ZIP' },
};

export function FileTypeIcon({ extension, size = 'md', className = '' }) {
  const ext = String(extension || '').toLowerCase();
  const cfg = TYPE_STYLES[ext] || {
    icon: FileGeneric,
    bg: 'bg-slate-100',
    text: 'text-slate-500',
    label: ext.toUpperCase() || 'FILE',
  };
  const Icon = cfg.icon;

  const sizes = {
    sm: { box: 'h-8 w-8 rounded-lg', icon: 'h-4 w-4' },
    md: { box: 'h-10 w-10 rounded-xl', icon: 'h-5 w-5' },
    lg: { box: 'h-12 w-12 rounded-xl', icon: 'h-6 w-6' },
  };
  const s = sizes[size] || sizes.md;

  return (
    <div
      className={`flex shrink-0 items-center justify-center ${s.box} ${cfg.bg} ${cfg.text} ${className}`}
    >
      <Icon className={s.icon} />
    </div>
  );
}

export function FileTypeBadge({ extension }) {
  const ext = String(extension || '').toLowerCase();
  const cfg = TYPE_STYLES[ext] || { bg: 'bg-slate-100', text: 'text-slate-600', label: ext.toUpperCase() || 'FILE' };
  return (
    <span className={`badge ${cfg.bg} ${cfg.text} uppercase tracking-wide text-[10px] font-semibold`}>
      {cfg.label}
    </span>
  );
}
