import React from 'react';
import { Link } from 'react-router-dom';
import {
  HardDrive,
  ShieldCheck,
  History,
  Share2,
  FolderKanban,
  Gauge,
  ArrowRight,
  Lock,
  Layers,
  CheckCircle2,
} from 'lucide-react';

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Strict Multi-Tenant Isolation',
    desc: 'Every club and department operates in an isolated tenant vault derived solely from verified JWT sessions — zero cross-org leaks.',
  },
  {
    icon: History,
    title: 'Immutable File Versioning',
    desc: 'Upload revised versions, inspect timestamps and authors, download past snapshots, and restore older versions in one click.',
  },
  {
    icon: Gauge,
    title: 'Atomic Storage Quotas',
    desc: 'Real-time quota enforcement (100 MB default, admin-configurable) prevents over-limit uploads and reclaims space on deletion.',
  },
  {
    icon: FolderKanban,
    title: 'Smart Organization & Search',
    desc: 'Nested folders, color coding, tags, starring, type filters, and instant search across PDF, DOCX, XLSX, PPTX, images, TXT, and ZIP.',
  },
  {
    icon: Share2,
    title: 'Controlled Share Links',
    desc: 'Generate expiring, view-only or download-capped public links with hashed tokens and one-click revocation.',
  },
  {
    icon: Layers,
    title: 'Full Audit Trail & RBAC',
    desc: 'Admin, Member, and Viewer roles with complete activity history across uploads, downloads, versions, and team changes.',
  },
];

const ORGS = [
  { name: 'ABES Coding Club', color: '#2563eb' },
  { name: 'AI/ML Department', color: '#4f46e5' },
  { name: 'Robotics Club', color: '#0284c7' },
  { name: 'Cultural Committee', color: '#7c3aed' },
  { name: 'Computer Science Dept', color: '#0d9488' },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-indigo-600 text-white shadow-sm">
              <HardDrive className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900">CampusDrive</span>
              <span className="ml-2 hidden rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-700 sm:inline">
                ABES Vault
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link to="/login" className="btn-ghost text-sm">
              Sign in
            </Link>
            <Link to="/register" className="btn-primary text-sm">
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-slate-50 via-white to-white">
        <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-[800px] -translate-x-1/2 rounded-full bg-brand-100/50 blur-3xl" />

        <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-16 text-center sm:px-6 sm:pt-24">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50/80 px-3.5 py-1.5 text-xs font-semibold text-brand-700">
            <Lock className="h-3.5 w-3.5" />
            Multi-Tenant Cloud File Vault for ABES Engineering College
          </div>

          <h1 className="mx-auto max-w-3xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
            Every campus team’s files,{' '}
            <span className="bg-gradient-to-r from-brand-600 to-indigo-600 bg-clip-text text-transparent">
              secured & versioned.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            CampusDrive gives clubs, committees, and academic departments an isolated, commercial-grade workspace to store, organize, preview, version, and share documents with real storage quotas and audit logs.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Link to="/register" className="btn-primary px-6 py-3 text-sm font-semibold shadow-soft">
              Open Your Workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/login" className="btn-secondary px-6 py-3 text-sm font-semibold">
              Sign in to Existing Org
            </Link>
          </div>

          {/* Trusted Org Pills */}
          <div className="mt-14">
            <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Built for ABES Campus Organizations
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {ORGS.map((org) => (
                <div
                  key={org.name}
                  className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 shadow-sm"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: org.color }}
                  />
                  {org.name}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">
            Engineered like a production SaaS platform
          </h2>
          <p className="mt-3 text-sm text-slate-600 sm:text-base">
            Backed by Node.js, Express, MongoDB Atlas, JWT authentication, and Cloudinary object storage.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="group rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-soft"
            >
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Security Banner */}
      <section className="border-t border-slate-100 bg-slate-50 py-14">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h3 className="text-xl font-bold text-slate-900">
              Ready to launch your organization’s vault?
            </h3>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                100 MB default org quota
              </span>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Magic-byte file verification
              </span>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Zero-trust tenant scoping
              </span>
            </div>
          </div>
          <Link to="/register" className="btn-primary shrink-0 px-5 py-2.5">
            Create Free Account
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-200/70 bg-white py-6 text-center text-xs text-slate-500">
        CampusDrive — ABES Campus File Vault · Multi-Tenant Document Management SaaS
      </footer>
    </div>
  );
}
