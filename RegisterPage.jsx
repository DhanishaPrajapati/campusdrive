import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  HardDrive,
  User,
  Mail,
  Lock,
  Building2,
  ArrowRight,
  AlertCircle,
  PlusCircle,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [orgs, setOrgs] = useState([]);
  const [loadingOrgs, setLoadingOrgs] = useState(true);
  const [mode, setMode] = useState('existing'); // 'existing' | 'new'

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [newOrganizationName, setNewOrganizationName] = useState('');
  const [newOrganizationCategory, setNewOrganizationCategory] = useState('club');
  const [designation, setDesignation] = useState('');
  const [rollNumber, setRollNumber] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/auth/organizations')
      .then(({ data }) => {
        const list = data.organizations || [];
        setOrgs(list);
        if (list.length > 0) {
          setOrganizationId(list[0]._id);
        } else {
          setMode('new');
        }
      })
      .catch(() => {
        setOrgs([]);
        setMode('new');
      })
      .finally(() => setLoadingOrgs(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    const payload = {
      name: name.trim(),
      email: email.trim(),
      password,
      designation: designation.trim(),
      rollNumber: rollNumber.trim(),
    };

    if (mode === 'existing') {
      payload.organizationId = organizationId;
    } else {
      payload.newOrganizationName = newOrganizationName.trim();
      payload.newOrganizationCategory = newOrganizationCategory;
    }

    try {
      const data = await register(payload);
      toast.success(data.message || 'Account created!');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Registration failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-lg">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-indigo-600 text-white shadow-sm">
            <HardDrive className="h-5 w-5" />
          </div>
          <div>
            <p className="text-lg font-bold leading-none text-slate-900">CampusDrive</p>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              ABES Campus File Vault
            </p>
          </div>
        </Link>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-8 shadow-soft">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Create your account
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Join your ABES club or department’s isolated workspace.
            </p>
          </div>

          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Org Mode Toggle */}
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setMode('existing')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                  mode === 'existing'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Join Organization
              </button>
              <button
                type="button"
                onClick={() => setMode('new')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                  mode === 'new'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <PlusCircle className="h-3.5 w-3.5" />
                Create New Org
              </button>
            </div>

            {mode === 'existing' ? (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Select Organization
                </label>
                <select
                  value={organizationId}
                  onChange={(e) => setOrganizationId(e.target.value)}
                  disabled={loadingOrgs || orgs.length === 0}
                  required
                  className="input-field py-2.5"
                >
                  {loadingOrgs ? (
                    <option>Loading organizations...</option>
                  ) : orgs.length === 0 ? (
                    <option>No organizations available yet</option>
                  ) : (
                    orgs.map((o) => (
                      <option key={o._id} value={o._id}>
                        {o.name} ({o.category})
                      </option>
                    ))
                  )}
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  You will only be able to access files belonging to this organization.
                </p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    New Organization Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newOrganizationName}
                    onChange={(e) => setNewOrganizationName(e.target.value)}
                    placeholder="e.g. Cybersecurity Society"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Category
                  </label>
                  <select
                    value={newOrganizationCategory}
                    onChange={(e) => setNewOrganizationCategory(e.target.value)}
                    className="input-field py-2.5"
                  >
                    <option value="club">Club</option>
                    <option value="department">Department</option>
                    <option value="committee">Committee</option>
                    <option value="lab">Lab</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aarav Sharma"
                    className="input-field pl-9"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@abes.ac.in"
                    className="input-field pl-9"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Role / Designation <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="e.g. Coordinator"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Roll / Faculty ID <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  type="text"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="e.g. 2200320100..."
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="input-field pl-9"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-2.5 text-sm font-semibold"
            >
              {submitting ? 'Creating workspace...' : 'Create Account'}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
