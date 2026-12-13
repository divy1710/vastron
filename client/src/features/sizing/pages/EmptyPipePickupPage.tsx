import React, { useEffect, useState } from 'react';
import {
  Truck,
  Plus,
  Search,
  X,
  AlertCircle,
  Disc,
  Pencil,
} from 'lucide-react';
import { SizingService } from '../services/sizing.service';
import type { SizingPipePickup, SizingOrder } from '../types/sizing.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';

export const EmptyPipePickupPage: React.FC = () => {
  const [pickups, setPickups] = useState<SizingPipePickup[]>([]);
  const [orders, setOrders] = useState<SizingOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [pipeSearch, setPipeSearch] = useState('');

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPickupId, setEditingPickupId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Form
  const [formData, setFormData] = useState({
    orderId: '',
    pickupDate: new Date().toISOString().slice(0, 10),
    challanNumber: '',
    tempoNumber: '',
    pipeInput: '', // raw comma/space separated
    pipeNumbers: [] as string[],
    remarks: '',
    allowOverIssue: false,
  });

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [pickupData, ordersData] = await Promise.all([
        SizingService.getPickups({
          search: search.trim() || undefined,
          pipeNumber: pipeSearch.trim() || undefined,
        }),
        SizingService.getOrders({
          status: undefined, // all active orders
        }),
      ]);
      setPickups(pickupData);
      setOrders(ordersData);
    } catch (err: any) {
      setError(err?.response?.data?.message || err.message || 'Failed to load empty pipe pickups');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [pipeSearch]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData();
  };

  const openCreateModal = () => {
    setEditingPickupId(null);
    setFormError(null);
    const activeOrder = orders.find(
      (o) => o.status !== 'COMPLETED' && o.status !== 'CANCELLED',
    );
    setFormData({
      orderId: activeOrder ? activeOrder._id : '',
      pickupDate: new Date().toISOString().slice(0, 10),
      challanNumber: '',
      tempoNumber: '',
      pipeInput: '',
      pipeNumbers: [],
      remarks: '',
      allowOverIssue: false,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (pickup: SizingPipePickup) => {
    setEditingPickupId(pickup._id);
    setFormError(null);
    const oid =
      typeof pickup.orderId === 'object' && pickup.orderId !== null
        ? (pickup.orderId as any)._id || (pickup.orderId as any).id
        : String(pickup.orderId || '');
    const pipes = pickup.pipeNumbers || [];
    setFormData({
      orderId: oid,
      pickupDate: pickup.pickupDate
        ? new Date(pickup.pickupDate).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      challanNumber: pickup.challanNumber || '',
      tempoNumber: pickup.tempoNumber || '',
      pipeInput: pipes.join(', '),
      pipeNumbers: pipes,
      remarks: pickup.remarks || '',
      allowOverIssue: false,
    });
    setIsModalOpen(true);
  };

  // Helper to parse pipes from input
  const handlePipeInputChange = (text: string) => {
    const rawTokens = text
      .split(/[\s,]+/)
      .map((t) => t.trim().toUpperCase())
      .filter(Boolean);
    const uniqueTokens = Array.from(new Set(rawTokens));
    setFormData((prev) => ({
      ...prev,
      pipeInput: text,
      pipeNumbers: uniqueTokens,
    }));
  };

  const selectedOrder = orders.find((o) => o._id === formData.orderId);
  const selectedPartyName =
    selectedOrder && typeof selectedOrder.partyId === 'object' && selectedOrder.partyId !== null
      ? (selectedOrder.partyId as any).name
      : String(selectedOrder?.partyId || '—');

  const pendingPipes = selectedOrder
    ? Math.max(0, selectedOrder.numberOfBeams - selectedOrder.totalEmptyPipesIssued)
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.orderId) {
      setFormError('Please select a Sizing Order');
      return;
    }
    if (!formData.challanNumber.trim()) {
      setFormError('Challan number is required');
      return;
    }
    if (!formData.tempoNumber.trim()) {
      setFormError('Tempo number is required');
      return;
    }
    if (formData.pipeNumbers.length === 0) {
      setFormError('Please enter at least one pipe number (e.g. 40, 41, 2, 5)');
      return;
    }

    setSubmitting(true);
    try {
      if (editingPickupId) {
        await SizingService.updatePickup(editingPickupId, {
          pickupDate: formData.pickupDate,
          challanNumber: formData.challanNumber.trim(),
          tempoNumber: formData.tempoNumber.trim().toUpperCase(),
          pipeNumbers: formData.pipeNumbers,
          remarks: formData.remarks.trim(),
          allowOverIssue: formData.allowOverIssue,
        });
      } else {
        await SizingService.createPickup({
          orderId: formData.orderId,
          pickupDate: formData.pickupDate,
          challanNumber: formData.challanNumber.trim(),
          tempoNumber: formData.tempoNumber.trim().toUpperCase(),
          pipeNumbers: formData.pipeNumbers,
          remarks: formData.remarks.trim(),
          allowOverIssue: formData.allowOverIssue,
        });
      }

      setIsModalOpen(false);
      setEditingPickupId(null);
      fetchData();
    } catch (err: any) {
      setFormError(
        err?.response?.data?.message ||
          err.message ||
          (editingPickupId ? 'Failed to update empty pipe pickup' : 'Failed to record empty pipe pickup'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Truck className="w-6 h-6 text-sky-400" />
            Empty Pipe Pickup Management
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Record empty pipe pickups by sizing company tempos with individual pipe number tracking.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-md shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          Record Pipe Pickup
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-900/30 border border-red-700/50 text-red-200 text-sm">
          {error}
        </div>
      )}

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-slate-900/80 border border-slate-800 p-3 rounded-lg">
        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <input
            type="text"
            placeholder="Search Challan #, Tempo #, Remarks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 bg-slate-800/80 border border-slate-700 rounded-md text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-400"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2" />
        </form>

        <div className="relative flex-1">
          <input
            type="text"
            placeholder="Search by specific pipe number (e.g. 40, 41)..."
            value={pipeSearch}
            onChange={(e) => setPipeSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 bg-slate-800/80 border border-slate-700 rounded-md text-xs text-white placeholder-slate-400 font-mono focus:outline-none focus:ring-1 focus:ring-sky-400"
          />
          <Disc className="w-4 h-4 text-slate-400 absolute left-2.5 top-2" />
        </div>

        <ViewModeToggle mode={viewMode} onChange={setViewMode} className="w-full sm:w-auto justify-center" />
      </div>

      {/* Pickups Table / Card View */}
      {viewMode === 'card' ? (
        loading ? (
          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-8 text-center text-slate-400 text-xs">
            Loading empty pipe pickups...
          </div>
        ) : !Array.isArray(pickups) || pickups.length === 0 ? (
          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-8 text-center text-slate-400 text-xs">
            No empty pipe pickups recorded yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {pickups.map((p) => {
              const partyName =
                typeof p.partyId === 'object' && p.partyId !== null
                  ? (p.partyId as any).name
                  : String(p.partyId || '—');
              const orderNum =
                typeof p.orderId === 'object' && p.orderId !== null
                  ? (p.orderId as any).orderNumber
                  : String(p.orderId || '—');
              return (
                <div
                  key={p._id}
                  className="rounded-xl bg-slate-900/90 border border-slate-800 p-4 space-y-3 shadow-sm hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono font-bold text-sm text-indigo-400">{orderNum}</div>
                      <div className="text-xs font-medium text-white mt-0.5">
                        {partyName} · <span className="text-slate-400">{formatDateDDMMYY(p.pickupDate)}</span>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-500/15 text-sky-400 border border-sky-500/30 font-mono">
                      {p.numberOfPipes} pipes
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800 text-xs font-mono">
                    <div>
                      <span className="block text-[10px] font-sans uppercase text-slate-500">Challan #</span>
                      <span className="text-slate-200">{p.challanNumber}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-sans uppercase text-slate-500">Tempo #</span>
                      <span className="text-slate-200 uppercase">{p.tempoNumber}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {p.pipeNumbers?.map((num) => (
                      <span
                        key={num}
                        className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] font-mono text-slate-300"
                      >
                        #{num}
                      </span>
                    ))}
                  </div>

                  {p.remarks && <p className="text-[11px] text-slate-400 italic">{p.remarks}</p>}

                  <div className="pt-2 border-t border-slate-800 flex justify-end">
                    <button
                      type="button"
                      onClick={() => openEditModal(p)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-700 text-xs font-semibold text-slate-300 hover:text-sky-300 hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
      <div className="rounded-xl bg-slate-900/90 border border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-200">
            <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider text-[11px] border-b border-slate-800 font-semibold">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Sizing Company</th>
                <th className="px-4 py-3">Challan #</th>
                <th className="px-4 py-3">Tempo #</th>
                <th className="px-4 py-3 text-center">Qty</th>
                <th className="px-4 py-3">Pipe Numbers</th>
                <th className="px-4 py-3">Remarks</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    Loading empty pipe pickups...
                  </td>
                </tr>
              ) : !Array.isArray(pickups) || pickups.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    No empty pipe pickups recorded yet.
                  </td>
                </tr>
              ) : (
                pickups.map((p) => {
                  const partyName =
                    typeof p.partyId === 'object' && p.partyId !== null
                      ? (p.partyId as any).name
                      : String(p.partyId || '—');
                  const orderNum =
                    typeof p.orderId === 'object' && p.orderId !== null
                      ? (p.orderId as any).orderNumber
                      : String(p.orderId || '—');

                  return (
                    <tr key={p._id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap">
                        {formatDateDDMMYY(p.pickupDate)}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-indigo-400">
                        {orderNum}
                      </td>
                      <td className="px-4 py-3 font-medium text-white">{partyName}</td>
                      <td className="px-4 py-3 font-mono text-slate-200">{p.challanNumber}</td>
                      <td className="px-4 py-3 font-mono text-slate-200 uppercase">{p.tempoNumber}</td>
                      <td className="px-4 py-3 text-center font-bold text-sky-400">
                        {p.numberOfPipes}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1 max-w-md">
                          {p.pipeNumbers?.map((num) => (
                            <span
                              key={num}
                              className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] font-mono text-slate-300"
                            >
                              #{num}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-400 text-[11px]">{p.remarks || '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          title="Edit Pipe Pickup"
                          className="p-1.5 rounded border border-slate-800 text-slate-400 hover:text-sky-300 hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Record Pickup Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Truck className="w-4 h-4 text-sky-400" />
                {editingPickupId ? 'Edit Empty Pipe Pickup' : 'Record Empty Pipe Pickup'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded bg-red-900/30 border border-red-700/50 text-red-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Order Selection */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Reference Sizing Order <span className="text-red-400">*</span>
                </label>
                <select
                  required
                  disabled={Boolean(editingPickupId)}
                  value={formData.orderId}
                  onChange={(e) => setFormData({ ...formData, orderId: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-md text-xs text-white focus:outline-none focus:ring-1 focus:ring-sky-400"
                >
                  <option value="">-- Select Sizing Order --</option>
                  {orders
                    .filter((o) => o.status !== 'COMPLETED' && o.status !== 'CANCELLED')
                    .map((o) => {
                      const pName =
                        typeof o.partyId === 'object' && o.partyId !== null
                          ? (o.partyId as any).name
                          : String(o.partyId);
                      const rem = Math.max(0, o.numberOfBeams - o.totalEmptyPipesIssued);
                      return (
                        <option key={o._id} value={o._id}>
                          {o.orderNumber} — {pName} ({o.itemName}, {rem} pipes pending)
                        </option>
                      );
                    })}
                </select>
              </div>

              {/* Auto-filled details */}
              {selectedOrder && (
                <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700/60 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Sizing Company:</span>
                    <span className="font-semibold text-white">{selectedPartyName}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Total Beams Ordered:</span>
                    <span className="font-semibold text-white">{selectedOrder.numberOfBeams}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Pending Pickup:</span>
                    <span className="font-bold text-amber-400">{pendingPipes} pipes</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Pickup Date <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.pickupDate}
                    onChange={(e) => setFormData({ ...formData, pickupDate: e.target.value })}
                    className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-md text-xs text-white focus:outline-none focus:ring-1 focus:ring-sky-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Challan Number <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CH-101"
                    value={formData.challanNumber}
                    onChange={(e) => setFormData({ ...formData, challanNumber: e.target.value })}
                    className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-md text-xs text-white uppercase focus:outline-none focus:ring-1 focus:ring-sky-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tempo Number <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="GJ-05-1234"
                    value={formData.tempoNumber}
                    onChange={(e) => setFormData({ ...formData, tempoNumber: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-md text-xs text-white uppercase focus:outline-none focus:ring-1 focus:ring-sky-400"
                  />
                </div>
              </div>

              {/* Individual Pipe Numbers Entry */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-300">
                    Pipe Numbers <span className="text-red-400">*</span> (Separate with commas or spaces)
                  </label>
                  <span className="text-xs font-bold text-sky-400">
                    {formData.pipeNumbers.length} {formData.pipeNumbers.length === 1 ? 'Pipe' : 'Pipes'} Counted
                  </span>
                </div>
                <textarea
                  rows={2}
                  required
                  placeholder="e.g. 40, 41, 2, 5"
                  value={formData.pipeInput}
                  onChange={(e) => handlePipeInputChange(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-md text-xs text-white font-mono placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-400"
                />

                {/* Badges preview */}
                {formData.pipeNumbers.length > 0 && (
                  <div className="flex flex-wrap gap-1 p-2 rounded bg-slate-950 border border-slate-800">
                    {formData.pipeNumbers.map((num) => (
                      <span
                        key={num}
                        className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 text-xs font-mono border border-sky-500/30 font-semibold"
                      >
                        #{num}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Over-issue Warning & Checkbox */}
              {selectedOrder && formData.pipeNumbers.length > pendingPipes && (
                <div className="p-3 rounded-lg bg-amber-950/60 border border-amber-700/60 text-amber-200 text-xs space-y-2">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-amber-400" />
                    Over-Issue Warning
                  </div>
                  <div>
                    This pickup contains {formData.pipeNumbers.length} pipes, which exceeds the {pendingPipes} pending pipes for this order ({selectedOrder.numberOfBeams} ordered - {selectedOrder.totalEmptyPipesIssued} already given).
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer pt-1 text-white font-medium">
                    <input
                      type="checkbox"
                      checked={formData.allowOverIssue}
                      onChange={(e) => setFormData({ ...formData, allowOverIssue: e.target.checked })}
                      className="rounded border-slate-700 text-amber-500 focus:ring-amber-400 bg-slate-900"
                    />
                    <span>Authorize Over-Issue of Empty Pipes</span>
                  </label>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Remarks</label>
                <input
                  type="text"
                  placeholder="e.g. Driver name, tempo contact..."
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-md text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-400"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-1.5 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-md transition-colors disabled:opacity-50"
                >
                  {submitting
                    ? editingPickupId
                      ? 'Saving Changes...'
                      : 'Recording...'
                    : editingPickupId
                      ? 'Save Changes'
                      : 'Record Empty Pipe Pickup'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmptyPipePickupPage;
