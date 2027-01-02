import React, { useEffect, useState } from 'react';
import { useTheme } from '@/context/ThemeContext';
import { superAdminService } from '../services/super-admin.service';
import type {
  FactoryListItem,
  FactoryDetailData,
  CreateFactoryInput,
  UpdateFactoryInput,
} from '../services/super-admin.service';
import {
  Plus,
  Search,
  CheckCircle,
  XCircle,
  Edit3,
  Eye,
  X,
  Sliders,
} from 'lucide-react';
import { FactoryModuleAccessModal } from '../components/FactoryModuleAccessModal';

export const FactoryManagementPage: React.FC = () => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [factories, setFactories] = useState<FactoryListItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [, setError] = useState<string | null>(null);

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState<FactoryListItem | null>(null);
  const [showDetailModal, setShowDetailModal] = useState<FactoryDetailData | null>(null);
  const [showModuleModal, setShowModuleModal] = useState<FactoryListItem | null>(null);

  // Form states
  const [createForm, setCreateForm] = useState<CreateFactoryInput>({
    name: '',
    code: '',
    address: '',
    city: '',
    state: 'Gujarat',
    country: 'India',
    phone: '',
    email: '',
  });
  const [editForm, setEditForm] = useState<UpdateFactoryInput>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchFactories = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await superAdminService.getFactories({
        search: search.trim() || undefined,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
      });
      setFactories(res.factories || []);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch factories');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFactories();
  }, [statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchFactories();
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setFormError(null);
      await superAdminService.createFactory(createForm);
      setShowCreateModal(false);
      setCreateForm({
        name: '',
        code: '',
        address: '',
        city: '',
        state: 'Gujarat',
        country: 'India',
        phone: '',
        email: '',
      });
      fetchFactories();
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Failed to create factory');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showEditModal) return;
    try {
      setSubmitting(true);
      setFormError(null);
      await superAdminService.updateFactory(showEditModal.id, editForm);
      setShowEditModal(null);
      fetchFactories();
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Failed to update factory');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (factory: FactoryListItem) => {
    const nextStatus = factory.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const confirmMsg =
      nextStatus === 'INACTIVE'
        ? `Are you sure you want to deactivate ${factory.name}? Deactivating a factory blocks users from accessing operational endpoints while preserving historical records.`
        : `Reactivate factory ${factory.name}?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      await superAdminService.toggleFactoryStatus(factory.id, nextStatus);
      fetchFactories();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to change factory status');
    }
  };

  const handleViewDetails = async (id: string) => {
    try {
      const data = await superAdminService.getFactoryById(id);
      setShowDetailModal(data);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to load factory details');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className={`text-2xl font-bold tracking-tight ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
            Factory Management
          </h1>
          <p className={`text-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Configure, inspect, update, and manage operational boundaries for all textile factories.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center space-x-2 bg-[#49372B] hover:bg-[#30251F] text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-md transition-all self-start sm:self-auto"
        >
          <Plus className="w-5 h-5" />
          <span>Create Factory</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className={`border rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 ${
        isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-950/60 border-slate-800'
      }`}>
        <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-80">
          <Search className={`w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or code..."
            className={`w-full pl-10 pr-4 py-2 border rounded-xl text-sm transition-colors focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52]/70 focus:border-[#49372B]'
                : 'bg-slate-900 border-slate-800 text-white placeholder-slate-500 focus:border-indigo-500'
            }`}
          />
        </form>

        <div className="flex items-center space-x-3 w-full sm:w-auto">
          <label className={`text-xs font-medium ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Status:</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`border rounded-xl px-3 py-2 text-sm focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                : 'bg-slate-900 border-slate-800 text-slate-200 focus:border-indigo-500'
            }`}
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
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
                <th className="py-3.5 px-4">Factory Details</th>
                <th className="py-3.5 px-4">Code</th>
                <th className="py-3.5 px-4">Location</th>
                <th className="py-3.5 px-4">Machines</th>
                <th className="py-3.5 px-4">Users</th>
                <th className="py-3.5 px-4">Assigned Admin</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'}`}>
              {loading ? (
                <tr>
                  <td colSpan={8} className={`py-8 text-center ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
                    Loading factories...
                  </td>
                </tr>
              ) : factories.length > 0 ? (
                factories.map((f) => (
                  <tr key={f.id} className={`transition-colors ${isLight ? 'hover:bg-[#FAF8F5]/80' : 'hover:bg-slate-900/40'}`}>
                    <td className={`py-4 px-4 font-medium ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                      <div className="flex items-center space-x-3">
                        <div className={`w-8 h-8 rounded-lg border flex items-center justify-center font-bold text-xs ${
                          isLight
                            ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#49372B]'
                            : 'bg-indigo-950 border-indigo-500/30 text-indigo-400'
                        }`}>
                          {f.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{f.name}</p>
                          <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{f.email || 'No email specified'}</p>
                        </div>
                      </div>
                    </td>
                    <td className={`py-4 px-4 font-mono text-xs font-semibold ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`}>{f.code}</td>
                    <td className={`py-4 px-4 text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>
                      {f.city ? `${f.city}, ${f.state}` : f.address || '—'}
                    </td>
                    <td className={`py-4 px-4 font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{f.machineCount}</td>
                    <td className={`py-4 px-4 font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{f.userCount}</td>
                    <td className="py-4 px-4 text-xs">
                      {f.assignedAdmin ? (
                        <div>
                          <p className={`font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{f.assignedAdmin.name}</p>
                          <p className={`text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{f.assignedAdmin.email}</p>
                        </div>
                      ) : (
                        <span className={`italic ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`}>Unassigned</span>
                      )}
                    </td>
                    <td className="py-4 px-4">
                      <span
                        className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                          f.status === 'ACTIVE'
                            ? (isLight ? 'bg-emerald-50 text-emerald-800 border border-emerald-300' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20')
                            : (isLight ? 'bg-rose-50 text-rose-800 border border-rose-300' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20')
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            f.status === 'ACTIVE'
                              ? (isLight ? 'bg-emerald-600' : 'bg-emerald-400')
                              : (isLight ? 'bg-rose-600' : 'bg-rose-400')
                          }`}
                        ></span>
                        <span>{f.status}</span>
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right space-x-2">
                      <button
                        onClick={() => setShowModuleModal(f)}
                        title="Manage Module Access"
                        className={`p-1.5 rounded-lg transition-colors ${
                          isLight
                            ? 'text-[#6B5B52] hover:text-[#49372B] hover:bg-[#FAF8F5]'
                            : 'text-slate-400 hover:text-cyan-400 hover:bg-slate-800'
                        }`}
                      >
                        <Sliders className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => handleViewDetails(f.id)}
                        title="View Detailed Statistics"
                        className={`p-1.5 rounded-lg transition-colors ${
                          isLight
                            ? 'text-[#6B5B52] hover:text-[#49372B] hover:bg-[#FAF8F5]'
                            : 'text-slate-400 hover:text-indigo-400 hover:bg-slate-800'
                        }`}
                      >
                        <Eye className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => {
                          setShowEditModal(f);
                          setEditForm({
                            name: f.name,
                            address: f.address,
                            city: f.city,
                            state: f.state,
                            country: f.country,
                            phone: f.phone,
                            email: f.email,
                            timezone: f.timezone,
                            telegramChatId: f.telegramChatId || '',
                            telegramEnabled: Boolean(f.telegramEnabled),
                          });
                        }}
                        title="Edit Factory Information"
                        className={`p-1.5 rounded-lg transition-colors ${
                          isLight
                            ? 'text-[#6B5B52] hover:text-amber-700 hover:bg-[#FAF8F5]'
                            : 'text-slate-400 hover:text-amber-400 hover:bg-slate-800'
                        }`}
                      >
                        <Edit3 className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => handleToggleStatus(f)}
                        title={f.status === 'ACTIVE' ? 'Deactivate Factory' : 'Activate Factory'}
                        className={`p-1.5 rounded-lg transition-colors ${
                          f.status === 'ACTIVE'
                            ? (isLight ? 'text-[#6B5B52] hover:text-rose-700 hover:bg-[#FAF8F5]' : 'text-slate-400 hover:text-rose-400 hover:bg-slate-800')
                            : (isLight ? 'text-[#6B5B52] hover:text-emerald-700 hover:bg-[#FAF8F5]' : 'text-slate-400 hover:text-emerald-400 hover:bg-slate-800')
                        }`}
                      >
                        {f.status === 'ACTIVE' ? (
                          <XCircle className="w-5 h-5" />
                        ) : (
                          <CheckCircle className="w-5 h-5" />
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className={`py-8 text-center ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
                    No factories match the search criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm ${
          isLight ? 'bg-black/40' : 'bg-slate-950/80'
        }`}>
          <div className={`border rounded-2xl w-full max-w-lg p-6 shadow-2xl relative ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-white'
          }`}>
            <button
              onClick={() => setShowCreateModal(false)}
              className={`absolute top-5 right-5 transition-colors ${
                isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'
              }`}
            >
              <X className="w-6 h-6" />
            </button>
            <h2 className={`text-xl font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Create New Factory</h2>
            <p className={`text-xs mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Add a new manufacturing facility to VASTRON platform.
            </p>

            {formError && (
              <div className={`mt-4 p-3 rounded-xl text-xs border ${
                isLight
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
              }`}>
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={`text-xs font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>Factory Name *</label>
                  <input
                    type="text"
                    required
                    value={createForm.name}
                    onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                    placeholder="e.g. Surat Weaving Unit 01"
                    className={`mt-1 w-full px-3 py-2 border rounded-xl text-sm focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52]/60 focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-800 text-white placeholder-slate-500 focus:border-indigo-500'
                    }`}
                  />
                </div>
                <div>
                  <label className={`text-xs font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>Factory Code *</label>
                  <input
                    type="text"
                    required
                    value={createForm.code}
                    onChange={(e) => setCreateForm({ ...createForm, code: e.target.value.toUpperCase() })}
                    placeholder="e.g. UNIT01"
                    className={`mt-1 w-full px-3 py-2 border rounded-xl text-sm font-mono uppercase focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52]/60 focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-800 text-white placeholder-slate-500 focus:border-indigo-500'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className={`text-xs font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>Address</label>
                <input
                  type="text"
                  value={createForm.address}
                  onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })}
                  placeholder="Street / GIDC Industrial Estate"
                  className={`mt-1 w-full px-3 py-2 border rounded-xl text-sm focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52]/60 focus:border-[#49372B]'
                      : 'bg-slate-950 border-slate-800 text-white placeholder-slate-500 focus:border-indigo-500'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={`text-xs font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>City</label>
                  <input
                    type="text"
                    value={createForm.city}
                    onChange={(e) => setCreateForm({ ...createForm, city: e.target.value })}
                    placeholder="Surat"
                    className={`mt-1 w-full px-3 py-2 border rounded-xl text-sm focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52]/60 focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-800 text-white placeholder-slate-500 focus:border-indigo-500'
                    }`}
                  />
                </div>
                <div>
                  <label className={`text-xs font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>State</label>
                  <input
                    type="text"
                    value={createForm.state}
                    onChange={(e) => setCreateForm({ ...createForm, state: e.target.value })}
                    placeholder="Gujarat"
                    className={`mt-1 w-full px-3 py-2 border rounded-xl text-sm focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52]/60 focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-800 text-white placeholder-slate-500 focus:border-indigo-500'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={`text-xs font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>Contact Phone</label>
                  <input
                    type="text"
                    value={createForm.phone}
                    onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                    placeholder="+91-9876543210"
                    className={`mt-1 w-full px-3 py-2 border rounded-xl text-sm focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52]/60 focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-800 text-white placeholder-slate-500 focus:border-indigo-500'
                    }`}
                  />
                </div>
                <div>
                  <label className={`text-xs font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>Contact Email</label>
                  <input
                    type="email"
                    value={createForm.email}
                    onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                    placeholder="factory@sbkt.com"
                    className={`mt-1 w-full px-3 py-2 border rounded-xl text-sm focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52]/60 focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-800 text-white placeholder-slate-500 focus:border-indigo-500'
                    }`}
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className={`px-4 py-2 rounded-xl text-sm transition-colors ${
                    isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#49372B] hover:bg-[#30251F] text-white rounded-xl text-sm font-semibold shadow-md transition-all disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Factory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && (
        <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm ${
          isLight ? 'bg-black/40' : 'bg-slate-950/80'
        }`}>
          <div className={`border rounded-2xl w-full max-w-lg p-6 shadow-2xl relative ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-white'
          }`}>
            <button
              onClick={() => setShowEditModal(null)}
              className={`absolute top-5 right-5 transition-colors ${
                isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'
              }`}
            >
              <X className="w-6 h-6" />
            </button>
            <h2 className={`text-xl font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Edit Factory Information</h2>
            <p className={`text-xs mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Stable code: <span className={`font-mono font-bold ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`}>{showEditModal.code}</span> (immutable)
            </p>

            {formError && (
              <div className={`mt-4 p-3 rounded-xl text-xs border ${
                isLight
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
              }`}>
                {formError}
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="mt-5 space-y-4">
              <div>
                <label className={`text-xs font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>Factory Name</label>
                <input
                  type="text"
                  required
                  value={editForm.name || ''}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className={`mt-1 w-full px-3 py-2 border rounded-xl text-sm focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                      : 'bg-slate-950 border-slate-800 text-white focus:border-indigo-500'
                  }`}
                />
              </div>

              <div>
                <label className={`text-xs font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>Address</label>
                <input
                  type="text"
                  value={editForm.address || ''}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  className={`mt-1 w-full px-3 py-2 border rounded-xl text-sm focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                      : 'bg-slate-950 border-slate-800 text-white focus:border-indigo-500'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={`text-xs font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>City</label>
                  <input
                    type="text"
                    value={editForm.city || ''}
                    onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                    className={`mt-1 w-full px-3 py-2 border rounded-xl text-sm focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-800 text-white focus:border-indigo-500'
                    }`}
                  />
                </div>
                <div>
                  <label className={`text-xs font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>Phone</label>
                  <input
                    type="text"
                    value={editForm.phone || ''}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className={`mt-1 w-full px-3 py-2 border rounded-xl text-sm focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-800 text-white focus:border-indigo-500'
                    }`}
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-[#E6E0D8] dark:border-slate-800 space-y-3">
                <div>
                  <label className={`text-xs font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                    Telegram Alerts Chat ID (Super Admin Only)
                  </label>
                  <input
                    type="text"
                    value={editForm.telegramChatId || ''}
                    onChange={(e) => setEditForm({ ...editForm, telegramChatId: e.target.value })}
                    placeholder="e.g. -1001234567890"
                    className={`mt-1 w-full px-3 py-2 border rounded-xl text-sm font-mono focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-800 text-white focus:border-indigo-500'
                    }`}
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editForm.telegramEnabled)}
                    onChange={(e) => setEditForm({ ...editForm, telegramEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[#49372B]"
                  />
                  <span>Enable Low Beam Telegram Alerts for this factory</span>
                </label>
              </div>

              <div className="flex justify-end space-x-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowEditModal(null)}
                  className={`px-4 py-2 rounded-xl text-sm transition-colors ${
                    isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#49372B] hover:bg-[#30251F] text-white rounded-xl text-sm font-semibold shadow-md transition-all disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Drawer / Modal */}
      {showDetailModal && (
        <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm ${
          isLight ? 'bg-black/40' : 'bg-slate-950/80'
        }`}>
          <div className={`border rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl relative ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-white'
          }`}>
            <button
              onClick={() => setShowDetailModal(null)}
              className={`absolute top-5 right-5 transition-colors ${
                isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'
              }`}
            >
              <X className="w-6 h-6" />
            </button>

            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-[#49372B] flex items-center justify-center font-bold text-white shadow">
                {showDetailModal.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h2 className={`text-xl font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{showDetailModal.name}</h2>
                <p className={`text-xs font-mono font-semibold ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`}>Code: {showDetailModal.code}</p>
              </div>
            </div>

            {/* Counts Grid */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mt-6">
              {[
                { label: 'Users', val: showDetailModal.counts.users },
                { label: 'Machines', val: showDetailModal.counts.machines },
                { label: 'Yarns', val: showDetailModal.counts.yarns },
                { label: 'Fabrics', val: showDetailModal.counts.fabrics },
                { label: 'Beams', val: showDetailModal.counts.beams },
                { label: 'Sheets', val: showDetailModal.counts.productionSheets },
              ].map((item) => (
                <div key={item.label} className={`p-3 rounded-xl border text-center ${
                  isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'
                }`}>
                  <p className={`text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{item.label}</p>
                  <p className={`text-lg font-bold mt-0.5 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{item.val}</p>
                </div>
              ))}
            </div>

            {/* Module Access Quick Action */}
            <div className={`mt-4 flex items-center justify-between p-3.5 rounded-xl border ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/80 border-slate-800'
            }`}>
              <div>
                <p className={`text-xs font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Factory Module Access</p>
                <p className={`text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                  Control which application modules (Production, Payroll, Analytics, etc.) this factory can access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowModuleModal(showDetailModal);
                  setShowDetailModal(null);
                }}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#49372B] hover:bg-[#30251F] text-white text-xs font-semibold transition shadow-md"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Configure Modules</span>
              </button>
            </div>

            {/* Administrators */}
            <div className="mt-6">
              <h3 className={`text-sm font-semibold mb-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Factory Administrators</h3>
              {showDetailModal.admins.length > 0 ? (
                <div className="space-y-2">
                  {showDetailModal.admins.map((admin) => (
                    <div
                      key={admin.id}
                      className={`p-3 rounded-xl border flex items-center justify-between ${
                        isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <div>
                        <p className={`text-sm font-medium ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{admin.name}</p>
                        <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{admin.email}</p>
                      </div>
                      <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${
                        isLight
                          ? 'bg-[#FAF8F5] text-[#49372B] border-[#E6E0D8]'
                          : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
                      }`}>
                        Active Administrator
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className={`text-xs ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`}>No administrators currently assigned.</p>
              )}
            </div>

            {/* Recent Activity */}
            <div className="mt-6">
              <h3 className={`text-sm font-semibold mb-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Recent Administrative Activity</h3>
              {showDetailModal.recentActivity.length > 0 ? (
                <div className="space-y-2">
                  {showDetailModal.recentActivity.map((log) => (
                    <div
                      key={log.id}
                      className={`p-2.5 rounded-lg border text-xs flex items-center justify-between ${
                        isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800/60'
                      }`}
                    >
                      <div>
                        <span className={`font-semibold ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`}>{log.action}</span>
                        <span className={`ml-2 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>by {log.actorName}</span>
                      </div>
                      <span className={`font-mono text-[10px] ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`}>
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className={`text-xs ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`}>No activity logged yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Module Access Configuration Modal */}
      <FactoryModuleAccessModal
        factory={showModuleModal}
        isOpen={showModuleModal !== null}
        onClose={() => setShowModuleModal(null)}
        onSaved={fetchFactories}
      />
    </div>
  );
};
