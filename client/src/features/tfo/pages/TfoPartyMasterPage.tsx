import React, { useState, useEffect } from 'react';
import {
  Users,
  Plus,
  Search,
  Edit2,
  Trash2,
  History,
  CheckCircle2,
  XCircle,
  RefreshCw,
  X,
  Send,
  Inbox,
  Download,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { TfoService } from '../services/tfo.service';
import { exportSingleDeliveryPDF, exportSingleReceiptPDF } from '../utils/tfo-export';
import type { TFOParty } from '../types/tfo.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';

export const TfoPartyMasterPage: React.FC = () => {
  const { user } = useAuth();
  const [parties, setParties] = useState<TFOParty[]>([]);
  const [search, setSearch] = useState<string>('');
  const [activeOnly, setActiveOnly] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [downloadingDeliveryId, setDownloadingDeliveryId] = useState<string | null>(null);
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<string | null>(null);

  // Form Modal state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingParty, setEditingParty] = useState<TFOParty | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Form Fields
  const [formData, setFormData] = useState<{
    name: string;
    contactPerson: string;
    phone: string;
    address: string;
    gstNumber: string;
    notes: string;
    shortagePercentage: number | '';
    isActive: boolean;
  }>({
    name: '',
    contactPerson: '',
    phone: '',
    address: '',
    gstNumber: '',
    notes: '',
    shortagePercentage: 0,
    isActive: true,
  });

  // Party Details / History Modal state
  const [historyModalOpen, setHistoryModalOpen] = useState<boolean>(false);
  const [historyData, setHistoryData] = useState<any | null>(null);
  const [historyLoading, setHistoryLoading] = useState<boolean>(false);

  const fetchParties = async () => {
    try {
      setLoading(true);
      const data = await TfoService.getParties({
        search: search || undefined,
        activeOnly: activeOnly || undefined,
      });
      setParties(data);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to fetch TFO parties');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParties();
  }, [search, activeOnly]);

  const handleOpenCreate = () => {
    setEditingParty(null);
    setFormData({
      name: '',
      contactPerson: '',
      phone: '',
      address: '',
      gstNumber: '',
      notes: '',
      shortagePercentage: 0,
      isActive: true,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (p: TFOParty) => {
    setEditingParty(p);
    setFormData({
      name: p.name,
      contactPerson: p.contactPerson || '',
      phone: p.phone || '',
      address: p.address || '',
      gstNumber: p.gstNumber || '',
      notes: p.notes || '',
      shortagePercentage: p.shortagePercentage !== undefined ? p.shortagePercentage : 0,
      isActive: p.isActive,
    });
    setIsModalOpen(true);
  };

  const handleSaveParty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Party name is required');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        ...formData,
        shortagePercentage:
          formData.shortagePercentage === '' ? 0 : Number(formData.shortagePercentage),
      };
      if (editingParty) {
        await TfoService.updateParty(editingParty._id, payload);
        toast.success('Party updated successfully');
      } else {
        await TfoService.createParty(payload);
        toast.success('Party created successfully');
      }
      setIsModalOpen(false);
      fetchParties();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save party');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (party: TFOParty) => {
    try {
      await TfoService.updateParty(party._id, { isActive: !party.isActive });
      toast.success(`Party ${!party.isActive ? 'activated' : 'deactivated'}`);
      fetchParties();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    }
  };

  const handleDeleteParty = async (party: TFOParty) => {
    if (!window.confirm(`Are you sure you want to delete "${party.name}"?`)) return;

    try {
      await TfoService.deleteParty(party._id);
      toast.success('Party deleted successfully');
      fetchParties();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Cannot delete party with existing transactions.');
    }
  };

  const handleViewHistory = async (partyId: string) => {
    try {
      setHistoryLoading(true);
      setHistoryModalOpen(true);
      const data = await TfoService.getPartyHistory(partyId);
      setHistoryData(data);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to fetch party transaction history');
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleDownloadDeliveryPdf = async (delivery: any) => {
    try {
      setDownloadingDeliveryId(delivery._id);
      const fullDelivery = await TfoService.getDeliveryById(delivery._id);
      exportSingleDeliveryPDF(fullDelivery, user?.factoryName || 'Textile Management Unit');
      toast.success(`Delivery Challan ${delivery.deliveryNumber} PDF downloaded`);
    } catch (err: any) {
      exportSingleDeliveryPDF(delivery, user?.factoryName || 'Textile Management Unit');
      toast.success(`Delivery Challan ${delivery.deliveryNumber} PDF downloaded`);
    } finally {
      setDownloadingDeliveryId(null);
    }
  };

  const handleDownloadReceiptPdf = async (receipt: any) => {
    try {
      setDownloadingReceiptId(receipt._id);
      const fullReceipt = await TfoService.getReceiptById(receipt._id);
      exportSingleReceiptPDF(fullReceipt, user?.factoryName || 'Textile Management Unit');
      toast.success(`Receipt ${receipt.receiptNumber} PDF downloaded`);
    } catch (err: any) {
      exportSingleReceiptPDF(receipt, user?.factoryName || 'Textile Management Unit');
      toast.success(`Receipt ${receipt.receiptNumber} PDF downloaded`);
    } finally {
      setDownloadingReceiptId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 p-4 rounded-xl border border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-cyan-400" />
            <span>TFO Party Master</span>
          </h2>
          <p className="text-xs text-slate-400">
            Manage external twisting job workers, contact details, and view ledger activity
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          <div className="relative w-full sm:w-auto">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search parties..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg pl-8 pr-3 py-2 w-full sm:w-48 focus:ring-1 focus:ring-cyan-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between sm:justify-start gap-3 w-full sm:w-auto">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={activeOnly}
                onChange={(e) => setActiveOnly(e.target.checked)}
                className="rounded bg-slate-800 border-slate-700 text-cyan-600 focus:ring-cyan-500"
              />
              <span>Active Only</span>
            </label>

            <ViewModeToggle mode={viewMode} onChange={setViewMode} className="shrink-0" />
          </div>

          <button
            onClick={handleOpenCreate}
            className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-3 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-cyan-600/20 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add TFO Party</span>
          </button>
        </div>
      </div>

      {/* Parties Table / Card View */}
      {viewMode === 'card' ? (
        loading ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500 text-xs">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
            Loading TFO parties...
          </div>
        ) : parties.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500 text-xs">
            No TFO parties found. Click "Add TFO Party" to register one.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {parties.map((p) => (
              <div
                key={p._id}
                className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 shadow-sm hover:border-slate-700 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white">{p.name}</h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {p.contactPerson || 'No contact'} · <span className="font-mono">{p.phone || '—'}</span>
                    </p>
                  </div>
                  <button
                    onClick={() => handleToggleStatus(p)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer ${
                      p.isActive
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {p.isActive ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                    <span>{p.isActive ? 'Active' : 'Inactive'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800 text-xs">
                  <div>
                    <span className="block text-[10px] uppercase text-slate-500">GST Number</span>
                    <span className="font-mono text-slate-300 uppercase">{p.gstNumber || '—'}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase text-slate-500">Allowed Shortage</span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                      {p.shortagePercentage !== undefined ? `${p.shortagePercentage}%` : '0%'}
                    </span>
                  </div>
                </div>

                {(p.address || p.notes) && (
                  <p className="text-[11px] text-slate-400 line-clamp-2">{p.address || p.notes}</p>
                )}

                <div className="pt-2 border-t border-slate-800 flex items-center justify-end gap-1.5">
                  <button
                    onClick={() => handleViewHistory(p._id)}
                    className="p-1.5 bg-slate-800 hover:bg-cyan-500/20 text-slate-400 hover:text-cyan-300 rounded transition-colors"
                    title="View Ledger & History"
                  >
                    <History className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleOpenEdit(p)}
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded transition-colors"
                    title="Edit Party"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDeleteParty(p)}
                    className="p-1.5 bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded transition-colors"
                    title="Delete Party"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800 uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-4 py-3">Party Name</th>
                <th className="px-4 py-3">Contact Person</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">GST Number</th>
                <th className="px-4 py-3 text-right">Allowed Shortage</th>
                <th className="px-4 py-3">Address</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-slate-500">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
                    Loading TFO parties...
                  </td>
                </tr>
              ) : parties.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-slate-500">
                    No TFO parties found. Click "Add TFO Party" to register one.
                  </td>
                </tr>
              ) : (
                parties.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3 font-semibold text-white">
                      <div>{p.name}</div>
                      {p.notes && <div className="text-[11px] text-slate-500 truncate max-w-xs">{p.notes}</div>}
                    </td>
                    <td className="px-4 py-3 text-slate-300">{p.contactPerson || '—'}</td>
                    <td className="px-4 py-3 text-slate-300 font-mono">{p.phone || '—'}</td>
                    <td className="px-4 py-3 text-slate-300 uppercase font-mono">{p.gstNumber || '—'}</td>
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                        {p.shortagePercentage !== undefined ? `${p.shortagePercentage}%` : '0%'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-400 max-w-xs truncate">{p.address || '—'}</td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => handleToggleStatus(p)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors ${
                          p.isActive
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                        title="Click to toggle status"
                      >
                        {p.isActive ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                        <span>{p.isActive ? 'Active' : 'Inactive'}</span>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleViewHistory(p._id)}
                          className="p-1.5 bg-slate-800 hover:bg-cyan-500/20 text-slate-400 hover:text-cyan-300 rounded transition-colors"
                          title="View Ledger & History"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(p)}
                          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded transition-colors"
                          title="Edit Party"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteParty(p)}
                          className="p-1.5 bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded transition-colors"
                          title="Delete Party"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-lg w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-lg font-bold text-white mb-4">
              {editingParty ? 'Edit TFO Party' : 'Add New TFO Party'}
            </h3>

            <form onSubmit={handleSaveParty} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Party Name <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. XYZ TFO Twisting Mills"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-cyan-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    value={formData.contactPerson}
                    onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                    placeholder="e.g. Ramesh Bhai"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Phone / Mobile
                  </label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="e.g. 9876543210"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    GST Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={formData.gstNumber}
                    onChange={(e) => setFormData({ ...formData, gstNumber: e.target.value.toUpperCase() })}
                    placeholder="24AAAAA0000A1Z5"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white uppercase focus:ring-1 focus:ring-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Allowed Shortage (%) <span className="text-[10px] text-amber-400 font-normal">(Process Loss)</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={formData.shortagePercentage !== undefined && formData.shortagePercentage !== null ? formData.shortagePercentage : ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          shortagePercentage: e.target.value === '' ? '' : Number(e.target.value),
                        })
                      }
                      placeholder="e.g. 1.5"
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-cyan-500 focus:outline-none pr-8 font-mono"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                      %
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Status
                </label>
                <select
                  value={formData.isActive ? 'true' : 'false'}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.value === 'true' })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-cyan-500 focus:outline-none"
                >
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Address</label>
                <textarea
                  rows={2}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Plot/Shed number, Industrial Estate, City..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Notes</label>
                <input
                  type="text"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Payment terms, specialized counts, machine type..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-cyan-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white shadow-md shadow-cyan-600/20"
                >
                  {submitting ? 'Saving...' : editingParty ? 'Update Party' : 'Create Party'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History & Ledger Modal */}
      {historyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl relative overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <History className="w-4 h-4 text-cyan-400" />
                  <span>Party Ledger & Transaction History</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 font-mono">
                    Shortage: {historyData?.party?.shortagePercentage || 0}%
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  {historyData?.party?.name} {historyData?.party?.phone && `• ${historyData.party.phone}`}
                </p>
              </div>
              <button
                onClick={() => setHistoryModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {historyLoading ? (
                <div className="text-center py-12 text-slate-400">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-cyan-500" />
                  Loading history...
                </div>
              ) : historyData ? (
                <>
                  {/* Summary Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-800">
                      <div className="text-[11px] text-slate-400">Total Delivered</div>
                      <div className="text-sm font-bold text-white mt-1">
                        {historyData.summary.totalDeliveredWeightKg} KG
                      </div>
                    </div>
                    <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-800">
                      <div className="text-[11px] text-slate-400">Total Received</div>
                      <div className="text-sm font-bold text-emerald-400 mt-1">
                        {historyData.summary.totalReceivedWeightKg} KG
                      </div>
                    </div>
                    <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-800">
                      <div className="text-[11px] text-slate-400">Pending (No Shortage)</div>
                      <div className="text-sm font-bold text-cyan-400 mt-1 font-mono">
                        {historyData.summary.pendingWithoutShortageKg ?? historyData.summary.pendingWeightKg} KG
                      </div>
                    </div>
                    <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-800">
                      <div className="text-[11px] text-slate-400">Pending (With Shortage)</div>
                      <div className="text-sm font-bold text-amber-300 mt-1 font-mono">
                        {historyData.summary.pendingWithShortageKg ?? historyData.summary.pendingWeightKg} KG
                      </div>
                    </div>
                    <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-800">
                      <div className="text-[11px] text-slate-400">Empty Pending Return</div>
                      <div className="text-sm font-bold text-amber-400 mt-1 font-mono">
                        {(historyData.summary.emptyRollsPendingReturn ?? historyData.summary.pendingRolls ?? 0).toLocaleString('en-IN')} Rolls
                      </div>
                    </div>
                  </div>

                  {/* Deliveries */}
                  <div>
                    <h4 className="text-xs font-bold text-slate-300 uppercase mb-2 flex items-center gap-1.5">
                      <Send className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Deliveries ({historyData.deliveries.length})</span>
                    </h4>
                    <div className="border border-slate-800 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
                          <tr>
                            <th className="px-3 py-2">Delivery No</th>
                            <th className="px-3 py-2">Date</th>
                            <th className="px-3 py-2">Weight</th>
                            <th className="px-3 py-2">Rolls Given</th>
                            <th className="px-3 py-2">Status</th>
                            <th className="px-3 py-2 text-right">Challan PDF</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {historyData.deliveries.map((d: any) => (
                            <tr key={d._id}>
                              <td className="px-3 py-2 font-mono text-cyan-400">{d.deliveryNumber}</td>
                              <td className="px-3 py-2 text-slate-300">
                                {formatDateDDMMYY(d.deliveryDate)}
                              </td>
                              <td className="px-3 py-2 text-white font-medium">{d.totalWeightKg} KG</td>
                              <td className="px-3 py-2 text-slate-300">{d.emptyRollsGiven}</td>
                              <td className="px-3 py-2">
                                <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-slate-800 text-slate-300">
                                  {d.status}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDownloadDeliveryPdf(d)}
                                  disabled={downloadingDeliveryId === d._id}
                                  className="inline-flex items-center gap-1 px-2 py-1 bg-slate-800 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-400 border border-slate-700 rounded text-[10px] font-semibold transition-colors"
                                  title="Download Yarn Delivery Challan PDF"
                                >
                                  {downloadingDeliveryId === d._id ? (
                                    <RefreshCw className="w-3 h-3 animate-spin text-cyan-400" />
                                  ) : (
                                    <Download className="w-3 h-3 text-cyan-400" />
                                  )}
                                  <span>PDF</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Receipts */}
                  <div>
                    <h4 className="text-xs font-bold text-slate-300 uppercase mb-2 flex items-center gap-1.5">
                      <Inbox className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Receipts ({historyData.receipts.length})</span>
                    </h4>
                    <div className="border border-slate-800 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
                          <tr>
                            <th className="px-3 py-2">Receipt No</th>
                            <th className="px-3 py-2">Date</th>
                            <th className="px-3 py-2">Deliv Ref</th>
                            <th className="px-3 py-2">Weight</th>
                            <th className="px-3 py-2">Rolls Recd</th>
                            <th className="px-3 py-2">Rolls Ret</th>
                            <th className="px-3 py-2 text-right">Slip PDF</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {historyData.receipts.map((r: any) => (
                            <tr key={r._id}>
                              <td className="px-3 py-2 font-mono text-emerald-400">{r.receiptNumber}</td>
                              <td className="px-3 py-2 text-slate-300">
                                {formatDateDDMMYY(r.receiptDate)}
                              </td>
                              <td className="px-3 py-2 font-mono text-slate-400">
                                {r.deliveryId?.deliveryNumber || '—'}
                              </td>
                              <td className="px-3 py-2 text-white font-medium">{r.totalWeightKg} KG</td>
                              <td className="px-3 py-2 text-slate-300">{r.finishedRolls}</td>
                              <td className="px-3 py-2 text-slate-300">{r.emptyRollsReturned}</td>
                              <td className="px-3 py-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDownloadReceiptPdf(r)}
                                  disabled={downloadingReceiptId === r._id}
                                  className="inline-flex items-center gap-1 px-2 py-1 bg-slate-800 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-400 border border-slate-700 rounded text-[10px] font-semibold transition-colors"
                                  title="Download Material Receipt Slip PDF"
                                >
                                  {downloadingReceiptId === r._id ? (
                                    <RefreshCw className="w-3 h-3 animate-spin text-emerald-400" />
                                  ) : (
                                    <Download className="w-3 h-3 text-emerald-400" />
                                  )}
                                  <span>PDF</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
