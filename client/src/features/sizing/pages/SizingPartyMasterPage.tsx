import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  X,
  AlertCircle,
  Building,
} from 'lucide-react';
import { SizingService } from '../services/sizing.service';
import type { SizingParty, SizingOrder } from '../types/sizing.types';
import { useTheme } from '@/context/ThemeContext';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';

export const SizingPartyMasterPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [parties, setParties] = useState<SizingParty[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [error, setError] = useState<string | null>(null);

  // Modal states
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [editingParty, setEditingParty] = useState<SizingParty | null>(null);
  const [viewingParty, setViewingParty] = useState<(SizingParty & { orders: SizingOrder[]; pipesCurrentlyWithParty: number; beamsPendingDelivery: number }) | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Form fields
  const [formData, setFormData] = useState({
    name: '',
    gstNumber: '',
    contactPerson: '',
    mobileNumber: '',
    address: '',
    notes: '',
    isActive: true,
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchParties = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await SizingService.getParties({
        search: search.trim() || undefined,
        isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
      });
      setParties(data);
    } catch (err: any) {
      setError(err?.response?.data?.message || err.message || 'Failed to load parties');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParties();
  }, [statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchParties();
  };

  const openCreateModal = () => {
    setEditingParty(null);
    setFormData({
      name: '',
      gstNumber: '',
      contactPerson: '',
      mobileNumber: '',
      address: '',
      notes: '',
      isActive: true,
    });
    setFormError(null);
    setIsFormModalOpen(true);
  };

  const openEditModal = (party: SizingParty) => {
    setEditingParty(party);
    setFormData({
      name: party.name,
      gstNumber: party.gstNumber || '',
      contactPerson: party.contactPerson || '',
      mobileNumber: party.mobileNumber || '',
      address: party.address || '',
      notes: party.notes || '',
      isActive: party.isActive,
    });
    setFormError(null);
    setIsFormModalOpen(true);
  };

  const openDetailModal = async (partyId: string) => {
    setIsDetailModalOpen(true);
    setDetailLoading(true);
    try {
      const detailed = await SizingService.getPartyById(partyId);
      setViewingParty(detailed);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to load party details');
      setIsDetailModalOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.name.trim()) {
      setFormError('Company name is required');
      return;
    }

    setSubmitting(true);
    try {
      if (editingParty) {
        await SizingService.updateParty(editingParty._id, formData);
      } else {
        await SizingService.createParty(formData);
      }
      setIsFormModalOpen(false);
      fetchParties();
    } catch (err: any) {
      setFormError(err?.response?.data?.message || err.message || 'Failed to save party');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteParty = async (party: SizingParty) => {
    const confirmMsg = party.totalOrdersCount && party.totalOrdersCount > 0
      ? `"${party.name}" has existing transaction history. It cannot be permanently deleted and will be deactivated instead. Proceed?`
      : `Are you sure you want to delete "${party.name}"?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await SizingService.deleteParty(party._id);
      alert(res.deactivated ? 'Party was set to Inactive' : 'Party deleted successfully');
      fetchParties();
    } catch (err: any) {
      alert(err?.response?.data?.message || err.message || 'Failed to delete party');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className={`text-2xl font-bold tracking-tight flex items-center gap-2 ${
            isLight ? 'text-[#30251F]' : 'text-white'
          }`}>
            <Building className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
            Sizing Party Master
          </h1>
          <p className={`text-xs mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Directory of sizing companies, contact details, outstanding pipe balances, and order histories.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg shadow-sm transition-colors ${
            isLight
              ? 'bg-[#49372B] hover:bg-[#30251F] text-white shadow-xs'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white'
          }`}
        >
          <Plus className="w-4 h-4" />
          Add Sizing Company
        </button>
      </div>

      {error && (
        <div className={`p-4 rounded-xl border text-sm ${
          isLight ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-red-900/30 border-red-700/50 text-red-200'
        }`}>
          {error}
        </div>
      )}

      {/* Filters Bar */}
      <div className={`flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-xl border ${
        isLight ? 'bg-white border-[#E6E0D8] shadow-xs' : 'bg-slate-900/80 border-slate-800'
      }`}>
        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md relative">
          <input
            type="text"
            placeholder="Search company name, GST, contact person, mobile..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`w-full pl-9 pr-4 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 transition-colors ${
              isLight
                ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder-[#92714F] focus:border-[#49372B] focus:ring-[#B08D62]'
                : 'bg-slate-800/80 border-slate-700 text-white placeholder-slate-400 focus:ring-indigo-400'
            }`}
          />
          <Search className={`w-4 h-4 absolute left-2.5 top-2.5 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`} />
        </form>

        <div className="flex items-center justify-between sm:justify-start gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-2 flex-1 sm:flex-initial">
            <span className={`text-xs font-medium shrink-0 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className={`w-full sm:w-auto border text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-1 transition-colors ${
                isLight
                  ? statusFilter !== 'all'
                    ? 'bg-[#49372B] text-white border-[#49372B] font-medium'
                    : 'bg-white border-[#D8CEC3] text-[#30251F] hover:bg-[#FAF8F5]'
                  : 'bg-slate-800 border-slate-700 text-slate-200 focus:ring-indigo-400'
              }`}
            >
              <option value="all" className={isLight ? 'bg-white text-[#30251F]' : ''}>All Status</option>
              <option value="active" className={isLight ? 'bg-white text-[#30251F]' : ''}>Active Only</option>
              <option value="inactive" className={isLight ? 'bg-white text-[#30251F]' : ''}>Inactive Only</option>
            </select>
          </div>

          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
        </div>
      </div>

      {/* Parties Table / Card View */}
      {viewMode === 'card' ? (
        loading ? (
          <div className={`rounded-xl border p-8 text-center text-xs ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#92714F]' : 'bg-slate-900/90 border-slate-800 text-slate-400'
          }`}>
            Loading sizing companies...
          </div>
        ) : !Array.isArray(parties) || parties.length === 0 ? (
          <div className={`rounded-xl border p-8 text-center text-xs ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#92714F]' : 'bg-slate-900/90 border-slate-800 text-slate-400'
          }`}>
            No sizing companies found. Click "Add Sizing Company" to create one.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {parties.map((party) => (
              <div
                key={party._id}
                className={`rounded-xl border p-4 space-y-3 shadow-sm ${
                  isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className={`text-sm font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{party.name}</h3>
                    <p className={`text-[11px] font-mono mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                      {party.gstNumber || 'No GST'} · {party.contactPerson || '—'} {party.mobileNumber ? `(${party.mobileNumber})` : ''}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    party.isActive
                      ? isLight ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                      : isLight ? 'bg-slate-100 text-slate-600 border-slate-300' : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}>
                    {party.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className={`grid grid-cols-3 gap-2 pt-2 border-t text-xs ${
                  isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                }`}>
                  <div>
                    <span className={`block text-[10px] uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Orders</span>
                    <span className="font-bold">{party.totalOrdersCount ?? 0}</span>
                  </div>
                  <div>
                    <span className={`block text-[10px] uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Pipes w/ Party</span>
                    <span className="font-bold">{party.pipesCurrentlyWithParty ?? 0}</span>
                  </div>
                  <div>
                    <span className={`block text-[10px] uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Pending Beams</span>
                    <span className="font-bold">{party.beamsPendingDelivery ?? 0}</span>
                  </div>
                </div>

                <div className={`pt-2 border-t flex items-center justify-end gap-1.5 ${
                  isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                }`}>
                  <button
                    onClick={() => openDetailModal(party._id)}
                    title="View Details & History"
                    className={`p-1.5 rounded border transition-colors ${
                      isLight ? 'border-[#E6E0D8] text-[#49372B] hover:bg-[#F2EFEB]' : 'border-slate-800 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => openEditModal(party)}
                    title="Edit Company"
                    className={`p-1.5 rounded border transition-colors ${
                      isLight ? 'border-[#E6E0D8] text-[#49372B] hover:bg-[#F2EFEB]' : 'border-slate-800 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteParty(party)}
                    title="Delete / Deactivate"
                    className={`p-1.5 rounded border transition-colors ${
                      isLight ? 'border-[#E6E0D8] text-rose-700 hover:bg-rose-50' : 'border-slate-800 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
      <div className={`rounded-xl border overflow-hidden shadow-sm ${
        isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
      }`}>
        <div className="overflow-x-auto">
          <table className={`w-full text-left text-xs ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
            <thead className={`uppercase tracking-wider text-[11px] border-b font-semibold ${
              isLight ? 'bg-[#FAF8F5] text-[#49372B] border-[#E6E0D8]' : 'bg-slate-950/80 text-slate-400 border-slate-800'
            }`}>
              <tr>
                <th className="px-4 py-3">Company Name</th>
                <th className="px-4 py-3">GST Number</th>
                <th className="px-4 py-3">Contact & Mobile</th>
                <th className="px-4 py-3 text-center">Orders</th>
                <th className="px-4 py-3 text-center">Pipes With Party</th>
                <th className="px-4 py-3 text-center">Pending Beams</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isLight ? 'divide-[#E6E0D8]/70' : 'divide-slate-800/60'}`}>
              {loading ? (
                <tr>
                  <td colSpan={8} className={`px-4 py-8 text-center ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                    Loading sizing companies...
                  </td>
                </tr>
              ) : !Array.isArray(parties) || parties.length === 0 ? (
                <tr>
                  <td colSpan={8} className={`px-4 py-8 text-center ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                    No sizing companies found. Click "Add Sizing Company" to create one.
                  </td>
                </tr>
              ) : (
                parties.map((party) => (
                  <tr
                    key={party._id}
                    className={`transition-colors ${
                      isLight ? 'hover:bg-[#FAF8F5]' : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{party.name}</div>
                      {party.address && (
                        <div className={`text-[11px] truncate max-w-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{party.address}</div>
                      )}
                    </td>
                    <td className={`px-4 py-3 font-mono text-[11px] ${isLight ? 'text-[#49372B] font-medium' : 'text-slate-300'}`}>
                      {party.gstNumber || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className={isLight ? 'text-[#30251F]' : ''}>{party.contactPerson || '—'}</div>
                      {party.mobileNumber && (
                        <div className={`text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{party.mobileNumber}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{party.totalOrdersCount ?? 0}</span>
                      {party.activeOrdersCount ? (
                        <span className={`text-[10px] font-semibold ml-1 ${isLight ? 'text-[#92714F]' : 'text-indigo-400'}`}>
                          ({party.activeOrdersCount} active)
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {(party.pipesCurrentlyWithParty ?? 0) > 0 ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-[6px] text-xs font-semibold bg-[#49372B] text-white border border-[#92714F] hover:border-[#B08D62] transition-colors shadow-xs">
                          {party.pipesCurrentlyWithParty} {party.pipesCurrentlyWithParty === 1 ? 'pipe' : 'pipes'}
                        </span>
                      ) : (
                        <span className={isLight ? 'text-[#92714F]' : 'text-slate-500'}>0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {(party.beamsPendingDelivery ?? 0) > 0 ? (
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold border ${
                          isLight
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                        }`}>
                          {party.beamsPendingDelivery} beams
                        </span>
                      ) : (
                        <span className={isLight ? 'text-[#92714F]' : 'text-slate-500'}>0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-[6px] text-xs font-semibold border ${
                          party.isActive
                            ? isLight
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            : isLight
                              ? 'bg-[#F2EFEB] text-[#6B5B52] border-[#D8CEC3]'
                              : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {party.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openDetailModal(party._id)}
                          title="View Details & History"
                          className={`p-1.5 rounded border transition-colors ${
                            isLight
                              ? 'border-[#E6E0D8] text-[#49372B] hover:text-[#30251F] hover:bg-[#F2EFEB]'
                              : 'border-slate-800 text-slate-400 hover:text-indigo-300 hover:bg-slate-800'
                          }`}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(party)}
                          title="Edit Company"
                          className={`p-1.5 rounded border transition-colors ${
                            isLight
                              ? 'border-[#E6E0D8] text-[#49372B] hover:text-[#30251F] hover:bg-[#F2EFEB]'
                              : 'border-slate-800 text-slate-400 hover:text-amber-300 hover:bg-slate-800'
                          }`}
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteParty(party)}
                          title="Delete / Deactivate"
                          className={`p-1.5 rounded border transition-colors ${
                            isLight
                              ? 'border-[#E6E0D8] text-rose-700 hover:text-rose-800 hover:bg-rose-50'
                              : 'border-slate-800 text-slate-400 hover:text-red-400 hover:bg-slate-800'
                          }`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Add / Edit Modal */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className={`border rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl ${
            isLight
              ? 'bg-white border-[#E6E0D8] text-[#30251F]'
              : 'bg-slate-900 border-slate-800 text-slate-200'
          }`}>
            <div className={`flex items-center justify-between px-6 py-4 border-b ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
            }`}>
              <h3 className={`text-base font-bold flex items-center gap-2 ${
                isLight ? 'text-[#30251F]' : 'text-white'
              }`}>
                <Building className={`w-5 h-5 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
                {editingParty ? `Edit ${editingParty.name}` : 'Add New Sizing Company'}
              </h3>
              <button
                onClick={() => setIsFormModalOpen(false)}
                className={`p-1.5 rounded-lg transition-colors ${
                  isLight ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#F2EFEB]' : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
              {formError && (
                <div className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
                  isLight
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-red-900/30 border-red-700/50 text-red-200'
                }`}>
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className={`block text-xs font-medium mb-1 ${
                  isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                }`}>
                  Company Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ozone Textile, Shreeji Sizing"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 transition-colors ${
                    isLight
                      ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder-[#92714F] focus:border-[#49372B] focus:ring-[#B08D62]'
                      : 'bg-slate-800 border-slate-700 text-white placeholder-slate-500 focus:ring-indigo-400'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${
                    isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                  }`}>GST Number</label>
                  <input
                    type="text"
                    placeholder="24AAAAA0000A1Z5"
                    value={formData.gstNumber}
                    onChange={(e) => setFormData({ ...formData, gstNumber: e.target.value.toUpperCase() })}
                    className={`w-full px-3 py-2 border rounded-lg text-xs uppercase font-mono focus:outline-none focus:ring-1 transition-colors ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder-[#92714F] focus:border-[#49372B] focus:ring-[#B08D62]'
                        : 'bg-slate-800 border-slate-700 text-white placeholder-slate-500 focus:ring-indigo-400'
                    }`}
                  />
                </div>
                <div>
                  <label className={`block text-xs font-medium mb-1 ${
                    isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                  }`}>Contact Person</label>
                  <input
                    type="text"
                    placeholder="e.g. Ramesh Patel"
                    value={formData.contactPerson}
                    onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                    className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 transition-colors ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder-[#92714F] focus:border-[#49372B] focus:ring-[#B08D62]'
                        : 'bg-slate-800 border-slate-700 text-white placeholder-slate-500 focus:ring-indigo-400'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${
                    isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                  }`}>Mobile Number</label>
                  <input
                    type="text"
                    placeholder="+91 98765 43210"
                    value={formData.mobileNumber}
                    onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
                    className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 transition-colors ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder-[#92714F] focus:border-[#49372B] focus:ring-[#B08D62]'
                        : 'bg-slate-800 border-slate-700 text-white placeholder-slate-500 focus:ring-indigo-400'
                    }`}
                  />
                </div>
                <div className="flex items-center pt-5">
                  <label className={`flex items-center gap-2 cursor-pointer text-xs font-medium ${
                    isLight ? 'text-[#30251F]' : 'text-slate-300'
                  }`}>
                    <input
                      type="checkbox"
                      checked={formData.isActive}
                      onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                      className={`rounded ${
                        isLight
                          ? 'border-[#D8CEC3] text-[#49372B] focus:ring-[#B08D62] accent-[#49372B]'
                          : 'border-slate-700 text-indigo-600 focus:ring-indigo-400 bg-slate-800'
                      }`}
                    />
                    <span>Active Company</span>
                  </label>
                </div>
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${
                  isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                }`}>Factory Address</label>
                <textarea
                  rows={2}
                  placeholder="Plot No., GIDC, Sachin, Surat..."
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 transition-colors ${
                    isLight
                      ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder-[#92714F] focus:border-[#49372B] focus:ring-[#B08D62]'
                      : 'bg-slate-800 border-slate-700 text-white placeholder-slate-500 focus:ring-indigo-400'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${
                  isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                }`}>Notes / Terms</label>
                <textarea
                  rows={2}
                  placeholder="Payment terms, beam quality notes..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 transition-colors ${
                    isLight
                      ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder-[#92714F] focus:border-[#49372B] focus:ring-[#B08D62]'
                      : 'bg-slate-800 border-slate-700 text-white placeholder-slate-500 focus:ring-indigo-400'
                  }`}
                />
              </div>

              <div className={`flex justify-end gap-2.5 pt-3 border-t ${
                isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
              }`}>
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    isLight
                      ? 'text-[#49372B] bg-[#F2EFEB] hover:bg-[#E6E0D8] border border-[#D8CEC3]'
                      : 'text-slate-300 bg-slate-800 hover:bg-slate-700'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-5 py-2 text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 shadow-xs ${
                    isLight
                      ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                      : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                  }`}
                >
                  {submitting ? 'Saving...' : editingParty ? 'Update Company' : 'Save Company'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Details & History Modal */}
      {isDetailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className={`border rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl ${
            isLight
              ? 'bg-white border-[#E6E0D8] text-[#30251F]'
              : 'bg-slate-900 border-slate-800 text-slate-200'
          }`}>
            <div className={`flex items-center justify-between px-6 py-4 border-b ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
            }`}>
              <h3 className={`text-base font-bold flex items-center gap-2 ${
                isLight ? 'text-[#30251F]' : 'text-white'
              }`}>
                <Building className={`w-5 h-5 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
                {viewingParty ? viewingParty.name : 'Company Details'}
              </h3>
              <button
                onClick={() => setIsDetailModalOpen(false)}
                className={`p-1.5 rounded-lg transition-colors ${
                  isLight ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#F2EFEB]' : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {detailLoading ? (
                <div className={`py-12 text-center text-xs ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Loading details...</div>
              ) : viewingParty ? (
                <>
                  {/* Balance Highlights */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className={`p-3.5 rounded-xl border text-center shadow-xs ${
                      isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-800/80 border-slate-700'
                    }`}>
                      <div className={`text-[11px] uppercase tracking-wider font-semibold ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Total Orders</div>
                      <div className={`text-lg font-bold mt-1 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{viewingParty.orders?.length ?? 0}</div>
                    </div>
                    <div className={`p-3.5 rounded-xl border text-center shadow-xs ${
                      isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-800/80 border-slate-700'
                    }`}>
                      <div className={`text-[11px] uppercase tracking-wider font-semibold ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Pipes With Party</div>
                      <div className="text-lg font-bold text-amber-500 mt-1">{viewingParty.pipesCurrentlyWithParty}</div>
                    </div>
                    <div className={`p-3.5 rounded-xl border text-center shadow-xs ${
                      isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-800/80 border-slate-700'
                    }`}>
                      <div className={`text-[11px] uppercase tracking-wider font-semibold ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Pending Beams</div>
                      <div className="text-lg font-bold text-emerald-500 mt-1">{viewingParty.beamsPendingDelivery}</div>
                    </div>
                    <div className={`p-3.5 rounded-xl border text-center shadow-xs flex flex-col items-center justify-center ${
                      isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-800/80 border-slate-700'
                    }`}>
                      <div className={`text-[11px] uppercase tracking-wider font-semibold mb-1 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Status</div>
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-[6px] text-xs font-semibold border ${
                          viewingParty.isActive
                            ? isLight
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            : isLight
                              ? 'bg-[#F2EFEB] text-[#6B5B52] border-[#D8CEC3]'
                              : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {viewingParty.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </div>

                  {/* Company Info */}
                  <div className={`p-4 rounded-xl border space-y-2 text-xs ${
                    isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-800/50 border-slate-700/60'
                  }`}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <span className={`font-medium ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>GST: </span>
                        <span className={`font-mono font-medium ${isLight ? 'text-[#49372B]' : 'text-slate-200'}`}>{viewingParty.gstNumber || '—'}</span>
                      </div>
                      <div>
                        <span className={`font-medium ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Contact: </span>
                        <span className={isLight ? 'text-[#30251F]' : 'text-slate-200'}>
                          {viewingParty.contactPerson || '—'} {viewingParty.mobileNumber ? `(${viewingParty.mobileNumber})` : ''}
                        </span>
                      </div>
                    </div>
                    {viewingParty.address && (
                      <div>
                        <span className={`font-medium ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Address: </span>
                        <span className={isLight ? 'text-[#6B5B52]' : 'text-slate-200'}>{viewingParty.address}</span>
                      </div>
                    )}
                    {viewingParty.notes && (
                      <div>
                        <span className={`font-medium ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Notes: </span>
                        <span className={isLight ? 'text-[#6B5B52]' : 'text-slate-200'}>{viewingParty.notes}</span>
                      </div>
                    )}
                  </div>

                  {/* Orders History List */}
                  <div>
                    <h4 className={`text-xs font-bold uppercase tracking-wider mb-2 ${
                      isLight ? 'text-[#49372B]' : 'text-slate-300'
                    }`}>
                      Sizing Orders History ({viewingParty.orders?.length || 0})
                    </h4>
                    {!viewingParty.orders || viewingParty.orders.length === 0 ? (
                      <div className={`py-4 text-center text-xs ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                        No orders recorded for this company yet.
                      </div>
                    ) : (
                      <div className={`divide-y border rounded-xl overflow-hidden ${
                        isLight ? 'divide-[#E6E0D8] border-[#E6E0D8]' : 'divide-slate-800 border-slate-800'
                      }`}>
                        {viewingParty.orders.map((order) => (
                          <div
                            key={order._id}
                            className={`p-3.5 flex items-center justify-between text-xs transition-colors ${
                              isLight ? 'bg-white hover:bg-[#FAF8F5]' : 'bg-slate-800/30'
                            }`}
                          >
                            <div>
                              <div className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                                {order.orderNumber} • {order.itemName} ({order.pipeSize})
                              </div>
                              <div className={`text-[11px] mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                                {formatDateDDMMYY(order.orderDate)} • {order.numberOfBeams} beams • {order.lengthMeters.toLocaleString()} m
                              </div>
                            </div>
                            <div className="text-right">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                isLight
                                  ? 'bg-[#F2EFEB] text-[#49372B] border-[#D8CEC3]'
                                  : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                              }`}>
                                {order.status}
                              </span>
                              <div className={`text-[11px] mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                                Beams: {order.totalBeamsDelivered}/{order.numberOfBeams}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>

            <div className={`p-4 border-t flex justify-end ${
              isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-950/50'
            }`}>
              <button
                onClick={() => setIsDetailModalOpen(false)}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                  isLight
                    ? 'text-[#49372B] bg-[#F2EFEB] hover:bg-[#E6E0D8] border border-[#D8CEC3]'
                    : 'text-slate-300 bg-slate-800 hover:bg-slate-700'
                }`}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SizingPartyMasterPage;
