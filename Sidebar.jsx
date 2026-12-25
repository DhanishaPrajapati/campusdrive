import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderOpen,
  Star,
  Share2,
  Trash2,
  Users,
  Activity,
  UserCircle,
  LogOut,
  HardDrive,
  X,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { StorageBar } from '../common/StorageBar';
import { getInitials } from '../../utils/format';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/files', label: 'My Vault', icon: FolderOpen },
  { to: '/starred', label: 'Starred', icon: Star },
  { to: '/shared', label: 'Shared Links', icon: Share2 },
  { to: '/trash', label: 'Trash', icon: Trash2 },
];

const ORG_ITEMS = [
  { to: '/team', label: 'Team & Quota', icon: Users },
  { to: '/activity', label: 'Activity Log', icon: Activity },
  { to: '/profile', label: 'Profile', icon: UserCircle },
];

export function Sidebar({ open, onClose }) {
  const { user, organization, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const content = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200/80">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-indigo-600 text-white shadow-sm">
            <HardDrive className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-slate-900">
              CampusDrive
            </p>
            <p className="truncate text-[10px] font-medium uppercase tracking-wider text-slate-400">
              ABES File Vault
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Active Tenant Badge */}
      {organization && (
        <div className="mx-3 mt-4 rounded-xl border border-slate-200/70 bg-slate-50/80 p-3">
          <div className="flex items-center gap-2.5">
            <div
              className="h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-white"
              style={{ backgroundColor: organization.accentColor || '#2563eb' }}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900">
                {organization.name}
              </p>
              <p className="flex items-center gap-1 text-[10px] text-slate-500 capitalize">
                <ShieldCheck className="h-3 w-3 text-emerald-600" />
                Tenant Isolated · {organization.category}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        <div>
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          <div className="space-y-0.5">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={onClose}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-4.5 w-4.5 shrink-0 ${
                        isActive ? 'text-brand-600' : 'text-slate-400 group-hover:text-slate-600'
                      }`}
                    />
                    <span className="truncate">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Organization
          </p>
          <div className="space-y-0.5">
            {ORG_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={onClose}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-4.5 w-4.5 shrink-0 ${
                        isActive ? 'text-brand-600' : 'text-slate-400 group-hover:text-slate-600'
                      }`}
                    />
                    <span className="truncate">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </div>
      </nav>

      {/* Storage Quota Mini Card */}
      {organization && (
        <div className="mx-3 mb-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">Storage Vault</span>
            <button
              onClick={() => {
                onClose?.();
                navigate('/team');
              }}
              className="text-[11px] font-medium text-brand-600 hover:text-brand-700"
            >
              Details
            </button>
          </div>
          <StorageBar
            usedBytes={organization.storageUsedBytes}
            quotaBytes={organization.storageQuotaBytes}
            compact
          />
        </div>
      )}

      {/* User Footer */}
      {user && (
        <div className="border-t border-slate-100 p-3">
          <div className="flex items-center gap-2.5 rounded-xl p-2 hover:bg-slate-50">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
              style={{ backgroundColor: user.avatarColor || '#2563eb' }}
            >
              {getInitials(user.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
              <p className="truncate text-[11px] capitalize text-slate-500">{user.role}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {content}
      </aside>

      {/* Mobile Drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] animate-fade-in"
            onClick={onClose}
          />
          <aside className="fixed inset-y-0 left-0 z-10 w-72 max-w-[85vw] shadow-float animate-slide-in-right">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
