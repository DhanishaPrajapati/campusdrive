import React, { useEffect, useState } from 'react';
import { Users, ShieldCheck, HardDrive, Save, UserMinus } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StorageBar } from '../components/common/StorageBar';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { formatBytes, formatDate, getInitials } from '../utils/format';

export function TeamPage() {
  const { user, isAdmin, updateOrganizationState } = useAuth();
  const toast = useToast();

  const [org, setOrg] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [quotaMB, setQuotaMB] = useState(100);
  const [maxFileMB, setMaxFileMB] = useState(25);
  const [allowExternalSharing, setAllowExternalSharing] = useState(true);
  const [saving, setSaving] = useState(false);

  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [orgRes, memRes] = await Promise.all([api.get('/org'), api.get('/org/members')]);
      const o = orgRes.data.organization;
      setOrg(o);
      setName(o.name);
      setDescription(o.description || '');
      setQuotaMB(Math.round(o.storageQuotaBytes / (1024 * 1024)));
      setMaxFileMB(Math.round(o.maxFileSizeBytes / (1024 * 1024)));
      setAllowExternalSharing(Boolean(o.allowExternalSharing));
      setMembers(memRes.data.members || []);
      updateOrganizationState(o);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveOrg = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.patch('/org', {
        name: name.trim(),
        description: description.trim(),
        storageQuotaMB: Number(quotaMB),
        maxFileSizeMB: Number(maxFileMB),
        allowExternalSharing,
      });
      setOrg((prev) => ({ ...prev, ...data.organization }));
      updateOrganizationState(data.organization);
      toast.success('Organization settings saved.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (memberId, role) => {
    try {
      const { data } = await api.patch(`/org/members/${memberId}/role`, { role });
      setMembers((prev) => prev.map((m) => (m._id === memberId ? { ...m, role: data.member.role } : m)));
      toast.success(data.message);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleRemoveMember = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await api.delete(`/org/members/${removeTarget._id}`);
      setMembers((prev) => prev.filter((m) => m._id !== removeTarget._id));
      toast.success(`${removeTarget.name} removed.`);
      setRemoveTarget(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Team & Quota</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Manage your organization’s storage limits, sharing policy, and member permissions.
        </p>
      </div>

      {/* Storage Quota Overview */}
      {org && (
        <div className="card p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <HardDrive className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">{org.name}</h2>
                <p className="text-xs capitalize text-slate-500">
                  Tenant ID: <span className="font-mono">{org._id}</span> · {org.category}
                </p>
              </div>
            </div>
            <span className="badge bg-emerald-50 text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Strict Tenant Isolation
            </span>
          </div>

          <StorageBar usedBytes={org.storageUsedBytes} quotaBytes={org.storageQuotaBytes} />
        </div>
      )}

      {/* Admin Organization Settings */}
      {isAdmin && org && (
        <form onSubmit={handleSaveOrg} className="card p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Workspace & Quota Settings</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Organization Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-field"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Storage Quota (MB)
                </label>
                <input
                  type="number"
                  min={10}
                  max={50000}
                  value={quotaMB}
                  onChange={(e) => setQuotaMB(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Max File Size (MB)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={maxFileMB}
                  onChange={(e) => setMaxFileMB(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-field resize-none"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={allowExternalSharing}
              onChange={(e) => setAllowExternalSharing(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Allow members to create expiring external share links
          </label>

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="btn-primary">
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      )}

      {/* Members Directory */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <Users className="h-4.5 w-4.5 text-slate-500" />
            <h2 className="text-base font-semibold text-slate-900">
              Organization Members ({members.length})
            </h2>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-6 py-3">Member</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Files</th>
                <th className="px-4 py-3">Uploaded</th>
                <th className="px-4 py-3">Joined</th>
                {isAdmin && <th className="px-6 py-3 text-right">Manage</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-400">
                    Loading members...
                  </td>
                </tr>
              ) : (
                members.map((m) => (
                  <tr key={m._id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: m.avatarColor || '#2563eb' }}
                        >
                          {getInitials(m.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {m.name}
                            {m._id === user?._id && (
                              <span className="ml-1.5 text-[10px] font-medium text-brand-600">(You)</span>
                            )}
                          </p>
                          <p className="truncate text-xs text-slate-500">{m.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {isAdmin ? (
                        <select
                          value={m.role}
                          onChange={(e) => handleRoleChange(m._id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold capitalize text-slate-700 focus:border-brand-400 focus:outline-none"
                        >
                          <option value="admin">Admin</option>
                          <option value="member">Member</option>
                          <option value="viewer">Viewer</option>
                        </select>
                      ) : (
                        <span className="badge bg-slate-100 capitalize text-slate-700">
                          {m.role}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-700">
                      {m.fileCount || 0}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {formatBytes(m.totalBytesUploaded || 0)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">
                      {formatDate(m.createdAt)}
                    </td>
                    {isAdmin && (
                      <td className="px-6 py-3.5 text-right">
                        {m._id !== user?._id && (
                          <button
                            onClick={() => setRemoveTarget(m)}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleRemoveMember}
        loading={removing}
        danger
        title="Remove Member?"
        message={`Deactivate ${removeTarget?.name} (${removeTarget?.email})? They will lose access to your organization’s vault immediately.`}
        confirmLabel="Remove Member"
      />
    </div>
  );
}
