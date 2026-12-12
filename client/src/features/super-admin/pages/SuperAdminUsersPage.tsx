import React, { useEffect, useState } from 'react';
import { useTheme } from '@/context/ThemeContext';
import axiosInstance from '@/lib/axios';
import { superAdminService } from '../services/super-admin.service';
import type { FactoryListItem } from '../services/super-admin.service';
import { UserRole } from '@/features/auth/types/auth.types';
import {
  Search,
  CheckCircle,
  XCircle,
  KeyRound,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

interface PlatformUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  factoryId?: string;
  isActive: boolean;
  createdAt: string;
}

export const SuperAdminUsersPage: React.FC = () => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [factories, setFactories] = useState<FactoryListItem[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [factoryFilter, setFactoryFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Change Password modal state
  const [passwordTarget, setPasswordTarget] = useState<PlatformUser | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(null);
      const [usersRes, factoryRes] = await Promise.all([
        axiosInstance.get('/users', {
          params: {
            search: search.trim() || undefined,
            role: roleFilter || undefined,
            factoryId: factoryFilter || undefined,
            limit: 50,
          },
        }),
        superAdminService.getFactories({ limit: 100 }),
      ]);
      setUsers(usersRes.data.data.users || []);
      setFactories(factoryRes.factories || []);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [roleFilter, factoryFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchUsers();
  };

  const handleToggleStatus = async (user: PlatformUser) => {
    const nextStatus = !user.isActive;
    const confirmMsg = nextStatus
      ? `Activate user ${user.name}?`
      : `Deactivate user ${user.name}? They will immediately lose access to all APIs.`;

    if (!window.confirm(confirmMsg)) return;

    try {
      await axiosInstance.patch(`/users/${user.id}/status`, { isActive: nextStatus });
      fetchUsers();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update user status');
    }
  };

  const openPasswordModal = (u: PlatformUser) => {
    setPasswordTarget(u);
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError(null);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordTarget) return;
    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match');
      return;
    }

    setSavingPassword(true);
    setPasswordError(null);
    try {
      await axiosInstance.post(`/users/${passwordTarget.id}/reset-password`, {
        newPassword,
      });
      toast.success(`Password updated for ${passwordTarget.name}`);
      setPasswordTarget(null);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPasswordError(err.response?.data?.message || 'Failed to update password');
    } finally {
      setSavingPassword(false);
    }
  };

  const getFactoryName = (fid?: string) => {
    if (!fid) return 'Platform-wide';
    const found = factories.find((f) => f.id === fid);
    return found ? `${found.name} (${found.code})` : fid;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className={`text-2xl font-bold tracking-tight ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
          Platform User Directory
        </h1>
        <p className={`text-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
          Super Admin cross-factory view of all registered operators, managers, and administrators.
        </p>
      </div>

      {error && (
        <div className={`p-4 border rounded-xl text-sm ${
          isLight ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
        }`}>
          {error}
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className={`border rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4 ${
        isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-950/60 border-slate-800'
      }`}>
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-72">
          <Search className={`w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className={`w-full pl-10 pr-4 py-2 border rounded-xl text-sm transition-colors focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52]/70 focus:border-[#49372B]'
                : 'bg-slate-900 border-slate-800 text-white placeholder-slate-500 focus:border-indigo-500'
            }`}
          />
        </form>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className={`border rounded-xl px-3 py-2 text-sm focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                : 'bg-slate-900 border-slate-800 text-slate-200 focus:border-indigo-500'
            }`}
          >
            <option value="">All Roles</option>
            <option value={UserRole.SUPER_ADMIN}>Super Admin</option>
            <option value={UserRole.FACTORY_ADMIN}>Factory Admin</option>
            <option value={UserRole.MANAGER}>Manager</option>
            <option value={UserRole.OPERATOR}>Operator</option>
            <option value={UserRole.VIEWER}>Viewer</option>
          </select>

          <select
            value={factoryFilter}
            onChange={(e) => setFactoryFilter(e.target.value)}
            className={`border rounded-xl px-3 py-2 text-sm focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                : 'bg-slate-900 border-slate-800 text-slate-200 focus:border-indigo-500'
            }`}
          >
            <option value="">All Factories</option>
            {factories.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.code})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className={`border rounded-2xl overflow-hidden shadow-sm ${
        isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800 shadow-xl'
      }`}>
        <div className="overflow-x-auto">
          <table className={`w-full text-left text-sm ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
            <thead className={`text-xs uppercase border-b ${
              isLight
                ? 'bg-[#FAF8F5] text-[#6B5B52] border-[#E6E0D8]'
                : 'bg-slate-900/90 text-slate-400 border-slate-800'
            }`}>
              <tr>
                <th className="py-3.5 px-4">User</th>
                <th className="py-3.5 px-4">Email</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4">Factory Scope</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'}`}>
              {loading ? (
                <tr>
                  <td colSpan={6} className={`py-8 text-center ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
                    Loading users...
                  </td>
                </tr>
              ) : users.length > 0 ? (
                users.map((u) => (
                  <tr key={u.id} className={`transition-colors ${isLight ? 'hover:bg-[#FAF8F5]/80' : 'hover:bg-slate-900/40'}`}>
                    <td className={`py-4 px-4 font-medium flex items-center space-x-3 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                      <div className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs ${
                        isLight
                          ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#49372B]'
                          : 'bg-slate-800 border-slate-700 text-slate-300'
                      }`}>
                        {u.name.slice(0, 2).toUpperCase()}
                      </div>
                      <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{u.name}</span>
                    </td>
                    <td className={`py-4 px-4 font-mono text-xs ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>{u.email}</td>
                    <td className="py-4 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          u.role === UserRole.SUPER_ADMIN
                            ? (isLight ? 'bg-purple-50 text-purple-800 border border-purple-200' : 'bg-purple-500/10 text-purple-400 border border-purple-500/20')
                            : u.role === UserRole.FACTORY_ADMIN
                            ? (isLight ? 'bg-indigo-50 text-indigo-800 border border-indigo-200' : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20')
                            : (isLight ? 'bg-[#FAF8F5] text-[#49372B] border border-[#E6E0D8]' : 'bg-slate-800 text-slate-300')
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className={`py-4 px-4 text-xs font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                      {getFactoryName(u.factoryId)}
                    </td>
                    <td className="py-4 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                          u.isActive
                            ? (isLight ? 'bg-emerald-50 text-emerald-800 border border-emerald-300' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20')
                            : (isLight ? 'bg-rose-50 text-rose-800 border border-rose-300' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20')
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openPasswordModal(u)}
                          title="Change Password"
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            isLight
                              ? 'text-[#6B5B52] hover:text-[#49372B] hover:bg-[#FAF8F5]'
                              : 'text-slate-400 hover:text-indigo-400 hover:bg-slate-800'
                          }`}
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        {u.role !== UserRole.SUPER_ADMIN && (
                          <button
                            onClick={() => handleToggleStatus(u)}
                            title={u.isActive ? 'Deactivate User' : 'Activate User'}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              u.isActive
                                ? (isLight ? 'text-[#6B5B52] hover:text-rose-700 hover:bg-[#FAF8F5]' : 'text-slate-400 hover:text-rose-400 hover:bg-slate-800')
                                : (isLight ? 'text-[#6B5B52] hover:text-emerald-700 hover:bg-[#FAF8F5]' : 'text-slate-400 hover:text-emerald-400 hover:bg-slate-800')
                            }`}
                          >
                            {u.isActive ? (
                              <XCircle className="w-5 h-5" />
                            ) : (
                              <CheckCircle className="w-5 h-5" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className={`py-8 text-center ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
                    No users found matching query.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Change Password Modal */}
      {passwordTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div
            className={`w-full max-w-md rounded-2xl border p-6 shadow-xl space-y-4 ${
              isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className={`w-5 h-5 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
                <h2 className="text-base font-bold">Change User Password</h2>
              </div>
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                className={`p-1 rounded-lg ${isLight ? 'hover:bg-[#FAF8F5] text-[#6B5B52]' : 'hover:bg-slate-800 text-slate-400'}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={`rounded-xl p-3 text-xs border ${isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'}`}>
              <div className="font-semibold">{passwordTarget.name}</div>
              <div className="opacity-75 font-mono mt-0.5">{passwordTarget.email}</div>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-3">
              {passwordError && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
                  {passwordError}
                </div>
              )}

              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                  New Password *
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  minLength={8}
                  required
                  className={`w-full rounded-xl px-3 py-2 text-xs border focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                      : 'bg-slate-950 border-slate-800 text-white focus:border-indigo-500'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                  Confirm New Password *
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  minLength={8}
                  required
                  className={`w-full rounded-xl px-3 py-2 text-xs border focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                      : 'bg-slate-950 border-slate-800 text-white focus:border-indigo-500'
                  }`}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPasswordTarget(null)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    isLight ? 'border-[#E6E0D8] text-[#30251F] hover:bg-[#FAF8F5]' : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                    isLight ? 'bg-[#49372B] text-white hover:bg-[#30251F]' : 'bg-indigo-600 text-white hover:bg-indigo-500'
                  }`}
                >
                  {savingPassword ? 'Saving...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
