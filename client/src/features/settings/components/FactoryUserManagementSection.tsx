import React, { useEffect, useState } from 'react';
import {
  Users,
  Plus,
  Search,
  CheckCircle,
  XCircle,
  Edit3,
  KeyRound,
  Shield,
  Lock,
  Loader2,
  X,
  Phone,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  factoryUserService,
  type FactoryUserItem,
  type CreateFactoryUserInput,
  type UpdateFactoryUserInput,
} from '../services/factory-user.service';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useTheme } from '@/context/ThemeContext';
import { UserRole, ROLE_LABELS } from '@/features/auth/types/auth.types';
import { APP_MODULE_DEFINITIONS } from '@/types/modules';
import { authService } from '@/features/auth/services/auth.service';
import { formatDateDDMMYY } from '@/utils/dateFormat';

const getRoleBadgeClasses = (role: UserRole, isLight: boolean) => {
  if (isLight) {
    switch (role) {
      case UserRole.SUPER_ADMIN:
        return 'bg-purple-100 text-purple-800 border-purple-300';
      case UserRole.FACTORY_ADMIN:
        return 'bg-amber-100 text-[#49372B] border-amber-300 font-semibold';
      case UserRole.MANAGER:
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case UserRole.OPERATOR:
        return 'bg-orange-100 text-orange-800 border-orange-300';
      case UserRole.FABRIC_INSPECTOR:
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case UserRole.VIEWER:
      default:
        return 'bg-stone-100 text-stone-800 border-stone-300';
    }
  }
  switch (role) {
    case UserRole.SUPER_ADMIN:
      return 'bg-purple-500/10 text-purple-400 border-purple-500/20';
    case UserRole.FACTORY_ADMIN:
      return 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20';
    case UserRole.MANAGER:
      return 'bg-sky-500/10 text-sky-400 border-sky-500/20';
    case UserRole.OPERATOR:
      return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
    case UserRole.FABRIC_INSPECTOR:
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    case UserRole.VIEWER:
    default:
      return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
  }
};

export const FactoryUserManagementSection: React.FC = () => {
  const { user: currentUser } = useAuth();
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [users, setUsers] = useState<FactoryUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  // Factory module availability
  const [factoryModules, setFactoryModules] = useState<Record<string, boolean>>({});

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState<FactoryUserItem | null>(null);
  const [showPermsModal, setShowPermsModal] = useState<FactoryUserItem | null>(null);
  const [showPasswordModal, setShowPasswordModal] = useState<FactoryUserItem | null>(null);

  // Form states
  const [addForm, setAddForm] = useState<CreateFactoryUserInput>({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: UserRole.OPERATOR,
    modulePermissions: {
      production: true,
      machines: true,
      beams: true,
      yarn: true,
      fabric: true,
      payroll: false,
      analytics: false,
      reports: false,
    },
    isActive: true,
  });

  const [editForm, setEditForm] = useState<UpdateFactoryUserInput>({});
  const [userPerms, setUserPerms] = useState<Record<string, boolean>>({});
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Fetch users & permissions
  const loadData = async () => {
    try {
      setLoading(true);
      const [usersData, permsData] = await Promise.all([
        factoryUserService.listUsers({
          search: search.trim() || undefined,
          role: roleFilter || undefined,
          isActive: statusFilter === 'ACTIVE' ? true : statusFilter === 'INACTIVE' ? false : undefined,
          limit: 100,
        }),
        authService.getPermissions(),
      ]);
      setUsers(usersData.users || []);
      setFactoryModules(permsData.factoryModules || {});
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load factory users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [roleFilter, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
  };

  // ─── Add User ─────────────────────────────────────────────────────────────
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await factoryUserService.createUser(addForm);
      toast.success(`User ${addForm.name} created successfully`);
      setShowAddModal(false);
      setAddForm({
        name: '',
        email: '',
        phone: '',
        password: '',
        role: UserRole.OPERATOR,
        modulePermissions: {
          production: true,
          machines: true,
          beams: true,
          yarn: true,
          fabric: true,
          payroll: false,
          analytics: false,
          reports: false,
        },
        isActive: true,
      });
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to create user');
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Edit User ────────────────────────────────────────────────────────────
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showEditModal) return;
    try {
      setSubmitting(true);
      await factoryUserService.updateUser(showEditModal.id, editForm);
      toast.success(`User updated successfully`);
      setShowEditModal(null);
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update user');
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Save Permissions ─────────────────────────────────────────────────────
  const handleSavePermissions = async () => {
    if (!showPermsModal) return;
    try {
      setSubmitting(true);
      await factoryUserService.updatePermissions(showPermsModal.id, userPerms);
      toast.success(`Permissions updated for ${showPermsModal.name}`);
      setShowPermsModal(null);
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update permissions');
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Toggle User Status ───────────────────────────────────────────────────
  const handleToggleStatus = async (user: FactoryUserItem) => {
    const nextStatus = !user.isActive;
    const confirmMsg = nextStatus
      ? `Activate user ${user.name}?`
      : `Deactivate user ${user.name}? They will immediately be blocked from accessing all APIs.`;

    if (!window.confirm(confirmMsg)) return;

    try {
      await factoryUserService.changeStatus(user.id, nextStatus);
      toast.success(`User ${user.name} ${nextStatus ? 'activated' : 'deactivated'}`);
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    }
  };

  // ─── Reset Password ───────────────────────────────────────────────────────
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showPasswordModal) return;
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (newPassword.length < 8) {
      toast.error('Password must be at least 8 characters long');
      return;
    }

    try {
      setSubmitting(true);
      await factoryUserService.resetPassword(showPasswordModal.id, newPassword);
      toast.success(`Password reset successfully for ${showPasswordModal.name}`);
      setShowPasswordModal(null);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to reset password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className={`text-xl font-bold tracking-tight flex items-center gap-2 ${
            isLight ? 'text-[#30251F]' : 'text-white'
          }`}>
            <Users className={`w-5 h-5 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
            <span>Factory User Management</span>
          </h2>
          <p className={`text-xs mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Create, manage staff credentials, and assign module access permissions for this factory.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className={`inline-flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold active:scale-98 transition-all self-start sm:self-auto ${
            isLight
              ? 'bg-[#49372B] hover:bg-[#3d2e24] text-white shadow-md shadow-[#49372B]/20'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30'
          }`}
        >
          <Plus className="w-4 h-4" />
          <span>Add Factory User</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className={`rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 border ${
        isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-950/60 border-slate-800'
      }`}>
        <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-80">
          <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${
            isLight ? 'text-[#6B5B52]' : 'text-slate-400'
          }`} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone..."
            className={`w-full pl-9 pr-4 py-2 rounded-xl text-xs transition-colors focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52] focus:border-[#49372B]'
                : 'bg-slate-900 border border-slate-800 text-white placeholder-slate-500 focus:border-indigo-500'
            }`}
          />
        </form>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className={`rounded-xl px-3 py-2 text-xs focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                : 'bg-slate-900 border border-slate-800 text-slate-200 focus:border-indigo-500'
            }`}
          >
            <option value="">All Roles</option>
            <option value={UserRole.FACTORY_ADMIN}>Factory Admin</option>
            <option value={UserRole.MANAGER}>Production Manager</option>
            <option value={UserRole.OPERATOR}>Loom Operator</option>
            <option value={UserRole.FABRIC_INSPECTOR}>Mending / Folding Worker</option>
            <option value={UserRole.VIEWER}>Data Viewer</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className={`rounded-xl px-3 py-2 text-xs focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                : 'bg-slate-900 border border-slate-800 text-slate-200 focus:border-indigo-500'
            }`}
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Deactivated Only</option>
          </select>
        </div>
      </div>

      {/* User Table */}
      <div className={`rounded-2xl overflow-hidden border ${
        isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-950/60 border-slate-800 shadow-xl'
      }`}>
        <div className="overflow-x-auto">
          <table className={`w-full text-left text-xs ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
            <thead className={`text-[11px] uppercase border-b ${
              isLight ? 'bg-[#FAF8F5] text-[#49372B] border-[#E6E0D8]' : 'bg-slate-900/90 text-slate-400 border-slate-800'
            }`}>
              <tr>
                <th className="py-3.5 px-4">User Details</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4">Assigned Modules</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Created Date</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'}`}>
              {loading ? (
                <tr>
                  <td colSpan={6} className={`py-12 text-center ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                    <Loader2 className={`w-6 h-6 animate-spin mx-auto mb-2 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
                    <span>Loading users...</span>
                  </td>
                </tr>
              ) : users.length > 0 ? (
                users.map((u) => {
                  const badgeClasses = getRoleBadgeClasses(u.role, isLight);
                  const isSelf = u.id === currentUser?.id;

                  // Active assigned modules
                  const enabledModulesList = APP_MODULE_DEFINITIONS.filter((def) => {
                    if (u.role === UserRole.FACTORY_ADMIN) {
                      return factoryModules[def.key] === true;
                    }
                    if (u.modulePermissions && u.modulePermissions[def.key] !== undefined) {
                      return u.modulePermissions[def.key] === true && factoryModules[def.key] === true;
                    }
                    return false;
                  });

                  return (
                    <tr key={u.id} className={isLight ? 'hover:bg-[#FAF8F5] transition-colors' : 'hover:bg-slate-800/30 transition-colors'}>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs border ${
                            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#49372B]' : 'bg-slate-800 border-slate-700/60 text-slate-200'
                          }`}>
                            {u.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <p className={`font-semibold flex items-center gap-1.5 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                              <span>{u.name}</span>
                              {isSelf && (
                                <span className={`text-[10px] px-1.5 py-0.2 rounded border ${
                                  isLight ? 'bg-[#49372B]/10 text-[#49372B] border-[#49372B]/30' : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
                                }`}>
                                  You
                                </span>
                              )}
                            </p>
                            <p className={`text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{u.email}</p>
                            {u.phone && (
                              <p className={`text-[10px] flex items-center gap-1 mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
                                <Phone className="w-2.5 h-2.5" />
                                <span>{u.phone}</span>
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badgeClasses}`}
                        >
                          {ROLE_LABELS[u.role] || u.role}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        {u.role === UserRole.FACTORY_ADMIN ? (
                          <span className={`text-[10px] font-medium px-2 py-0.5 rounded border ${
                            isLight
                              ? 'text-[#49372B] bg-[#49372B]/10 border-[#49372B]/30'
                              : 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20'
                          }`}>
                            All Factory Modules
                          </span>
                        ) : enabledModulesList.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {enabledModulesList.map((m) => (
                              <span
                                key={m.key}
                                className={`text-[10px] px-1.5 py-0.5 rounded border ${
                                  isLight
                                    ? 'bg-[#FAF8F5] text-[#30251F] border-[#E6E0D8]'
                                    : 'bg-slate-800/80 text-slate-300 border-slate-700/60'
                                }`}
                              >
                                {m.label.split(' ')[0]}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className={`text-[10px] italic ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>No modules granted</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                            u.isActive
                              ? isLight
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : isLight
                                ? 'bg-rose-50 text-rose-800 border-rose-300'
                                : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              u.isActive
                                ? isLight ? 'bg-emerald-600' : 'bg-emerald-400'
                                : isLight ? 'bg-rose-600' : 'bg-rose-400'
                            }`}
                          />
                          <span>{u.isActive ? 'Active' : 'Deactivated'}</span>
                        </span>
                      </td>
                      <td className={`py-3.5 px-4 font-mono text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                        {formatDateDDMMYY(u.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-1.5">
                        <button
                          onClick={() => {
                            setShowEditModal(u);
                            setEditForm({
                              name: u.name,
                              email: u.email,
                              phone: u.phone || '',
                              role: u.role,
                            });
                          }}
                          title="Edit User"
                          className={`p-1.5 rounded-lg transition ${
                            isLight
                              ? 'text-[#6B5B52] hover:text-[#49372B] hover:bg-[#FAF8F5]'
                              : 'text-slate-400 hover:text-amber-400 hover:bg-slate-800'
                          }`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {u.role !== UserRole.FACTORY_ADMIN && (
                          <button
                            onClick={() => {
                              setShowPermsModal(u);
                              setUserPerms(u.modulePermissions || {});
                            }}
                            title="Manage Module Permissions"
                            className={`p-1.5 rounded-lg transition ${
                              isLight
                                ? 'text-[#6B5B52] hover:text-[#49372B] hover:bg-[#FAF8F5]'
                                : 'text-slate-400 hover:text-indigo-400 hover:bg-slate-800'
                            }`}
                          >
                            <Shield className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setShowPasswordModal(u);
                            setNewPassword('');
                            setConfirmPassword('');
                          }}
                          title="Reset Password"
                          className={`p-1.5 rounded-lg transition ${
                            isLight
                              ? 'text-[#6B5B52] hover:text-[#49372B] hover:bg-[#FAF8F5]'
                              : 'text-slate-400 hover:text-cyan-400 hover:bg-slate-800'
                          }`}
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        {!isSelf && (
                          <button
                            onClick={() => handleToggleStatus(u)}
                            title={u.isActive ? 'Deactivate User' : 'Activate User'}
                            className={`p-1.5 rounded-lg transition ${
                              isLight
                                ? u.isActive
                                  ? 'text-[#6B5B52] hover:text-rose-600 hover:bg-[#FAF8F5]'
                                  : 'text-[#6B5B52] hover:text-emerald-700 hover:bg-[#FAF8F5]'
                                : u.isActive
                                  ? 'text-slate-400 hover:text-rose-400 hover:bg-slate-800'
                                  : 'text-slate-400 hover:text-emerald-400 hover:bg-slate-800'
                            }`}
                          >
                            {u.isActive ? (
                              <XCircle className="w-4 h-4" />
                            ) : (
                              <CheckCircle className="w-4 h-4" />
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className={`py-8 text-center ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
                    No factory users found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ─── ADD USER MODAL ─── */}
      {showAddModal && (
        <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm overflow-y-auto animate-fade-in ${
          isLight ? 'bg-black/40' : 'bg-slate-950/80'
        }`}>
          <div className={`rounded-2xl w-full max-w-lg p-6 shadow-2xl my-8 border ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-white'
          }`}>
            <div className={`flex items-center justify-between pb-4 border-b ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}>
              <h3 className={`text-base font-bold flex items-center gap-2 ${
                isLight ? 'text-[#30251F]' : 'text-white'
              }`}>
                <Users className={`w-5 h-5 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
                <span>Add Factory User</span>
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className={isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4 mt-4">
              <div>
                <label className={`text-xs font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Full Name *</label>
                <input
                  type="text"
                  required
                  value={addForm.name}
                  onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  placeholder="e.g. Ramesh Patel"
                  className={`mt-1 w-full px-3 py-2 rounded-xl text-xs focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52] focus:border-[#49372B]'
                      : 'bg-slate-950 border border-slate-800 text-white focus:border-indigo-500'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={`text-xs font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Email Address *</label>
                  <input
                    type="email"
                    required
                    value={addForm.email}
                    onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                    placeholder="operator@factory.com"
                    className={`mt-1 w-full px-3 py-2 rounded-xl text-xs focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52] focus:border-[#49372B]'
                        : 'bg-slate-950 border border-slate-800 text-white focus:border-indigo-500'
                    }`}
                  />
                </div>
                <div>
                  <label className={`text-xs font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Mobile Number (Optional)</label>
                  <input
                    type="tel"
                    value={addForm.phone}
                    onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                    placeholder="+91-9876543210"
                    className={`mt-1 w-full px-3 py-2 rounded-xl text-xs focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52] focus:border-[#49372B]'
                        : 'bg-slate-950 border border-slate-800 text-white focus:border-indigo-500'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={`text-xs font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Initial Password *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={addForm.password}
                    onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                    placeholder="Min 8 characters"
                    className={`mt-1 w-full px-3 py-2 rounded-xl text-xs focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52] focus:border-[#49372B]'
                        : 'bg-slate-950 border border-slate-800 text-white focus:border-indigo-500'
                    }`}
                  />
                </div>
                <div>
                  <label className={`text-xs font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Role *</label>
                  <select
                    value={addForm.role}
                    onChange={(e) => setAddForm({ ...addForm, role: e.target.value as any })}
                    className={`mt-1 w-full px-3 py-2 rounded-xl text-xs focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                        : 'bg-slate-950 border border-slate-800 text-white focus:border-indigo-500'
                    }`}
                  >
                    <option value={UserRole.OPERATOR}>Loom Operator</option>
                    <option value={UserRole.MANAGER}>Production Manager</option>
                    <option value={UserRole.VIEWER}>Data Viewer</option>
                    <option value={UserRole.FABRIC_INSPECTOR}>Mending / Folding Worker (Fabric Defect)</option>
                    <option value={UserRole.FACTORY_ADMIN}>Factory Admin</option>
                  </select>
                </div>
              </div>

              {/* Module Permissions Checklist */}
              {addForm.role === UserRole.FABRIC_INSPECTOR ? (
                <div className={`rounded-xl border p-3 text-xs ${
                  isLight ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                }`}>
                  Restricted worker account: only the <strong>Fabric Defect (Mending / Folding)</strong> module will be accessible.
                </div>
              ) : addForm.role !== UserRole.FACTORY_ADMIN && (
                <div className="pt-2">
                  <label className={`text-xs font-semibold block mb-1.5 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                    Assigned Module Permissions
                  </label>
                  <div className={`border rounded-xl p-3 space-y-2 max-h-48 overflow-y-auto ${
                    isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-950/60'
                  }`}>
                    {APP_MODULE_DEFINITIONS.map((def) => {
                      const factoryEnabled = factoryModules[def.key] === true;
                      const isChecked = Boolean(addForm.modulePermissions?.[def.key]);

                      return (
                        <div
                          key={def.key}
                          className={`flex items-start justify-between p-2 rounded-lg text-xs ${
                            factoryEnabled
                              ? isLight ? 'hover:bg-white' : 'hover:bg-slate-800/40'
                              : isLight ? 'opacity-60 bg-stone-100 cursor-not-allowed' : 'opacity-60 bg-slate-900/40 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-start space-x-2">
                            <input
                              type="checkbox"
                              disabled={!factoryEnabled}
                              checked={factoryEnabled && isChecked}
                              onChange={(e) => {
                                setAddForm({
                                  ...addForm,
                                  modulePermissions: {
                                    ...addForm.modulePermissions,
                                    [def.key]: e.target.checked,
                                  },
                                });
                              }}
                              className={`mt-0.5 rounded ${
                                isLight
                                  ? 'text-[#49372B] focus:ring-[#49372B] border-[#E6E0D8]'
                                  : 'text-indigo-600 focus:ring-indigo-500 bg-slate-900 border-slate-700'
                              }`}
                            />
                            <div>
                              <span className={`font-medium ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{def.label}</span>
                              {!factoryEnabled && (
                                <p className={`text-[10px] flex items-center gap-1 mt-0.5 ${isLight ? 'text-amber-800' : 'text-amber-400'}`}>
                                  <Lock className="w-2.5 h-2.5" />
                                  <span>This module is disabled for your factory. Contact Super Admin.</span>
                                </p>
                              )}
                            </div>
                          </div>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                            isLight ? 'bg-white text-[#6B5B52] border border-[#E6E0D8]' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {def.category}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className={`flex justify-end space-x-3 pt-4 border-t ${
                isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
              }`}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className={`px-4 py-2 text-xs transition-colors ${isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-5 py-2 rounded-xl text-xs font-semibold text-white active:scale-98 transition-all disabled:opacity-50 ${
                    isLight
                      ? 'bg-[#49372B] hover:bg-[#3d2e24] shadow-md shadow-[#49372B]/20'
                      : 'bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-600/30'
                  }`}
                >
                  {submitting ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── EDIT USER MODAL ─── */}
      {showEditModal && (
        <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in ${
          isLight ? 'bg-black/40' : 'bg-slate-950/80'
        }`}>
          <div className={`rounded-2xl w-full max-w-md p-6 shadow-2xl border ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-white'
          }`}>
            <div className={`flex items-center justify-between pb-4 border-b ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}>
              <h3 className={`text-base font-bold flex items-center gap-2 ${
                isLight ? 'text-[#30251F]' : 'text-white'
              }`}>
                <Edit3 className={`w-5 h-5 ${isLight ? 'text-[#49372B]' : 'text-amber-400'}`} />
                <span>Edit User: {showEditModal.name}</span>
              </h3>
              <button
                onClick={() => setShowEditModal(null)}
                className={isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 mt-4">
              <div>
                <label className={`text-xs font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Full Name *</label>
                <input
                  type="text"
                  required
                  value={editForm.name || ''}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className={`mt-1 w-full px-3 py-2 rounded-xl text-xs focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                      : 'bg-slate-950 border border-slate-800 text-white focus:border-indigo-500'
                  }`}
                />
              </div>

              <div>
                <label className={`text-xs font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Email Address *</label>
                <input
                  type="email"
                  required
                  value={editForm.email || ''}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className={`mt-1 w-full px-3 py-2 rounded-xl text-xs focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                      : 'bg-slate-950 border border-slate-800 text-white focus:border-indigo-500'
                  }`}
                />
              </div>

              <div>
                <label className={`text-xs font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Mobile Number</label>
                <input
                  type="tel"
                  value={editForm.phone || ''}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className={`mt-1 w-full px-3 py-2 rounded-xl text-xs focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                      : 'bg-slate-950 border border-slate-800 text-white focus:border-indigo-500'
                  }`}
                />
              </div>

              <div>
                <label className={`text-xs font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Role</label>
                <select
                  value={editForm.role || showEditModal.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value as any })}
                  className={`mt-1 w-full px-3 py-2 rounded-xl text-xs focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                      : 'bg-slate-950 border border-slate-800 text-white focus:border-indigo-500'
                  }`}
                >
                  <option value={UserRole.OPERATOR}>Loom Operator</option>
                  <option value={UserRole.MANAGER}>Production Manager</option>
                  <option value={UserRole.VIEWER}>Data Viewer</option>
                  <option value={UserRole.FABRIC_INSPECTOR}>Mending / Folding Worker (Fabric Defect)</option>
                  <option value={UserRole.FACTORY_ADMIN}>Factory Admin</option>
                </select>
              </div>

              <div className={`flex justify-end space-x-3 pt-4 border-t ${
                isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
              }`}>
                <button
                  type="button"
                  onClick={() => setShowEditModal(null)}
                  className={`px-4 py-2 text-xs transition-colors ${isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-5 py-2 rounded-xl text-xs font-semibold text-white active:scale-98 transition-all disabled:opacity-50 ${
                    isLight
                      ? 'bg-[#49372B] hover:bg-[#3d2e24] shadow-md shadow-[#49372B]/20'
                      : 'bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-600/30'
                  }`}
                >
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MANAGE PERMISSIONS MODAL ─── */}
      {showPermsModal && (
        <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm overflow-y-auto animate-fade-in ${
          isLight ? 'bg-black/40' : 'bg-slate-950/80'
        }`}>
          <div className={`rounded-2xl w-full max-w-lg p-6 shadow-2xl my-8 border ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-white'
          }`}>
            <div className={`flex items-center justify-between pb-4 border-b ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}>
              <div>
                <h3 className={`text-base font-bold flex items-center gap-2 ${
                  isLight ? 'text-[#30251F]' : 'text-white'
                }`}>
                  <Shield className={`w-5 h-5 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
                  <span>Module Permissions: {showPermsModal.name}</span>
                </h3>
                <p className={`text-xs mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{showPermsModal.email}</p>
              </div>
              <button
                onClick={() => setShowPermsModal(null)}
                className={isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 mt-4 max-h-96 overflow-y-auto pr-1">
              {APP_MODULE_DEFINITIONS.map((def) => {
                const factoryEnabled = factoryModules[def.key] === true;
                const isChecked = Boolean(userPerms[def.key]);

                return (
                  <div
                    key={def.key}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                      factoryEnabled
                        ? isChecked
                          ? isLight
                            ? 'bg-amber-50/60 border-[#49372B]/30'
                            : 'bg-indigo-950/20 border-indigo-500/30'
                          : isLight
                            ? 'bg-[#FAF8F5] border-[#E6E0D8]'
                            : 'bg-slate-950/60 border-slate-800'
                        : isLight
                          ? 'bg-[#FAF8F5]/50 border-[#E6E0D8]/60 opacity-50 cursor-not-allowed'
                          : 'bg-slate-950/30 border-slate-800/40 opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className={`text-xs font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{def.label}</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded ${
                          isLight ? 'bg-white text-[#6B5B52] border border-[#E6E0D8]' : 'bg-slate-800 text-slate-400'
                        }`}>
                          {def.category}
                        </span>
                      </div>
                      <p className={`text-[11px] mt-0.5 line-clamp-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                        {def.description}
                      </p>
                      {!factoryEnabled && (
                        <p className={`text-[10px] flex items-center gap-1 mt-1 font-medium ${isLight ? 'text-amber-800' : 'text-amber-400'}`}>
                          <Lock className="w-2.5 h-2.5" />
                          <span>This module is disabled for your factory. Contact Super Admin.</span>
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!factoryEnabled}
                      onClick={() => {
                        if (factoryEnabled) {
                          setUserPerms((prev) => ({
                            ...prev,
                            [def.key]: !isChecked,
                          }));
                        }
                      }}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        !factoryEnabled
                          ? isLight ? 'bg-stone-200 cursor-not-allowed' : 'bg-slate-800 cursor-not-allowed'
                          : isChecked
                          ? isLight ? 'bg-[#49372B]' : 'bg-indigo-600'
                          : isLight ? 'bg-stone-300' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                          isChecked && factoryEnabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className={`flex justify-end space-x-3 pt-4 border-t mt-5 ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}>
              <button
                type="button"
                onClick={() => setShowPermsModal(null)}
                className={`px-4 py-2 text-xs transition-colors ${isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSavePermissions}
                disabled={submitting}
                className={`px-5 py-2 rounded-xl text-xs font-semibold text-white active:scale-98 transition-all disabled:opacity-50 ${
                  isLight
                    ? 'bg-[#49372B] hover:bg-[#3d2e24] shadow-md shadow-[#49372B]/20'
                    : 'bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-600/30'
                }`}
              >
                {submitting ? 'Saving...' : 'Save Permissions'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── RESET PASSWORD MODAL ─── */}
      {showPasswordModal && (
        <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in ${
          isLight ? 'bg-black/40' : 'bg-slate-950/80'
        }`}>
          <div className={`rounded-2xl w-full max-w-sm p-6 shadow-2xl border ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-white'
          }`}>
            <div className={`flex items-center justify-between pb-4 border-b ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}>
              <h3 className={`text-base font-bold flex items-center gap-2 ${
                isLight ? 'text-[#30251F]' : 'text-white'
              }`}>
                <KeyRound className={`w-5 h-5 ${isLight ? 'text-[#49372B]' : 'text-cyan-400'}`} />
                <span>Reset User Password</span>
              </h3>
              <button
                onClick={() => setShowPasswordModal(null)}
                className={isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleResetPassword} className="space-y-4 mt-4">
              <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                Resetting password for <strong className={isLight ? 'text-[#30251F]' : 'text-white'}>{showPasswordModal.name}</strong> ({showPasswordModal.email}).
              </p>

              <div>
                <label className={`text-xs font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>New Password *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className={`mt-1 w-full px-3 py-2 rounded-xl text-xs focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52] focus:border-[#49372B]'
                      : 'bg-slate-950 border border-slate-800 text-white focus:border-indigo-500'
                  }`}
                />
              </div>

              <div>
                <label className={`text-xs font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Confirm New Password *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className={`mt-1 w-full px-3 py-2 rounded-xl text-xs focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52] focus:border-[#49372B]'
                      : 'bg-slate-950 border border-slate-800 text-white focus:border-indigo-500'
                  }`}
                />
              </div>

              <div className={`flex justify-end space-x-3 pt-3 border-t ${
                isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
              }`}>
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(null)}
                  className={`px-4 py-2 text-xs transition-colors ${isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-5 py-2 rounded-xl text-xs font-semibold text-white active:scale-98 transition-all disabled:opacity-50 ${
                    isLight
                      ? 'bg-[#49372B] hover:bg-[#3d2e24] shadow-md shadow-[#49372B]/20'
                      : 'bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-600/30'
                  }`}
                >
                  {submitting ? 'Resetting...' : 'Reset Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
