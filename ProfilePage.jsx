import React, { useState } from 'react';
import { Save, KeyRound, Building2, ShieldCheck } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate, getInitials } from '../utils/format';

export function ProfilePage() {
  const { user, organization, updateUserState } = useAuth();
  const toast = useToast();

  const [name, setName] = useState(user?.name || '');
  const [designation, setDesignation] = useState(user?.designation || '');
  const [rollNumber, setRollNumber] = useState(user?.rollNumber || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { data } = await api.patch('/auth/profile', {
        name: name.trim(),
        designation: designation.trim(),
        rollNumber: rollNumber.trim(),
        bio: bio.trim(),
      });
      updateUserState(data.user);
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSavingPwd(true);
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Password updated successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Profile Settings</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Update your personal details and account security credentials.
        </p>
      </div>

      {/* Summary Banner */}
      <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-center gap-4">
          <div
            className="flex h-16 w-16 items-center justify-center rounded-2xl text-xl font-bold text-white shadow-sm"
            style={{ backgroundColor: user?.avatarColor || '#2563eb' }}
          >
            {getInitials(user?.name || 'User')}
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">{user?.name}</h2>
            <p className="text-sm text-slate-500">{user?.email}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="badge bg-brand-50 capitalize text-brand-700">
                <ShieldCheck className="h-3 w-3" />
                {user?.role}
              </span>
              {organization && (
                <span className="badge bg-slate-100 text-slate-700">
                  <Building2 className="h-3 w-3" />
                  {organization.name}
                </span>
              )}
            </div>
          </div>
        </div>
        <p className="text-xs text-slate-400">
          Joined {formatDate(user?.createdAt)}
        </p>
      </div>

      {/* Profile Form */}
      <form onSubmit={handleSaveProfile} className="card p-6 space-y-4">
        <h3 className="text-base font-semibold text-slate-900">Personal Information</h3>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Designation / Role
            </label>
            <input
              type="text"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Roll Number / Faculty ID
          </label>
          <input
            type="text"
            value={rollNumber}
            onChange={(e) => setRollNumber(e.target.value)}
            className="input-field"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">Bio</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Tell your team a bit about your role..."
            className="input-field resize-none"
          />
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={savingProfile} className="btn-primary">
            <Save className="h-4 w-4" />
            {savingProfile ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Password Form */}
      <form onSubmit={handleChangePassword} className="card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4.5 w-4.5 text-slate-500" />
          <h3 className="text-base font-semibold text-slate-900">Change Password</h3>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              New Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="input-field"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={savingPwd} className="btn-secondary">
            {savingPwd ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </div>
  );
}
