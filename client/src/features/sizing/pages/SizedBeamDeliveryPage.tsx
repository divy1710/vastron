import React, { useEffect, useState } from 'react';
import {
  PackageCheck,
  Plus,
  Search,
  X,
  AlertCircle,
  Disc,
  Lock,
  Pencil,
} from 'lucide-react';
import { SizingService } from '../services/sizing.service';
import type { SizingDelivery, SizingOrder } from '../types/sizing.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';

export const SizedBeamDeliveryPage: React.FC = () => {
  const [deliveries, setDeliveries] = useState<SizingDelivery[]>([]);
  const [orders, setOrders] = useState<SizingOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [pipeSearch, setPipeSearch] = useState('');

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDeliveryId, setEditingDeliveryId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Outstanding pipes for selected order
  const [availablePipes, setAvailablePipes] = useState<string[]>([]);
  const [loadingPipes, setLoadingPipes] = useState(false);
  const [pipeSearchTerm, setPipeSearchTerm] = useState('');

  // Form
  const [formData, setFormData] = useState({
    orderId: '',
    deliveryDate: new Date().toISOString().slice(0, 10),
    deliveryChallanNumber: '',
    tempoNumber: '',
    numberOfBeamsDelivered: 0 as any,
    pipeNumbersReturned: [] as string[],
    remarks: '',
    allowOverDelivery: false,
  });

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [deliveriesData, ordersData] = await Promise.all([
        SizingService.getDeliveries({
          search: search.trim() || undefined,
          pipeNumber: pipeSearch.trim() || undefined,
        }),
        SizingService.getOrders({
          status: undefined,
        }),
      ]);
      setDeliveries(deliveriesData);
      setOrders(ordersData);
    } catch (err: any) {
      setError(err?.response?.data?.message || err.message || 'Failed to load deliveries');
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

  const loadPipesForOrder = async (orderId: string) => {
    if (!orderId) {
      setAvailablePipes([]);
      return;
    }
    setLoadingPipes(true);
    try {
      const pipes = await SizingService.getOutstandingPipesForOrder(orderId);
      setAvailablePipes(Array.isArray(pipes) ? pipes : []);
    } catch (err) {
      console.error('Failed to load outstanding pipes:', err);
      setAvailablePipes([]);
    } finally {
      setLoadingPipes(false);
    }
  };

  const handleOrderChange = (orderId: string) => {
    setFormData((prev) => ({
      ...prev,
      orderId,
      pipeNumbersReturned: [],
      numberOfBeamsDelivered: 0,
    }));
    setPipeSearchTerm('');
    if (orderId) {
      loadPipesForOrder(orderId);
    } else {
      setAvailablePipes([]);
    }
  };

  const openCreateModal = () => {
    setEditingDeliveryId(null);
    setFormError(null);
    const activeOrder = orders.find(
      (o) => o.status !== 'COMPLETED' && o.status !== 'CANCELLED',
    );
    const initialOrderId = activeOrder ? activeOrder._id : '';
    setFormData({
      orderId: initialOrderId,
      deliveryDate: new Date().toISOString().slice(0, 10),
      deliveryChallanNumber: '',
      tempoNumber: '',
      numberOfBeamsDelivered: 0,
      pipeNumbersReturned: [],
      remarks: '',
      allowOverDelivery: false,
    });
    setPipeSearchTerm('');
    if (initialOrderId) {
      loadPipesForOrder(initialOrderId);
    } else {
      setAvailablePipes([]);
    }
    setIsModalOpen(true);
  };

  const openEditModal = async (delivery: SizingDelivery) => {
    setEditingDeliveryId(delivery._id);
    setFormError(null);
    const oid =
      typeof delivery.orderId === 'object' && delivery.orderId !== null
        ? (delivery.orderId as any)._id || (delivery.orderId as any).id
        : String(delivery.orderId || '');
    const returned = delivery.pipeNumbersReturned || [];
    setFormData({
      orderId: oid,
      deliveryDate: delivery.deliveryDate
        ? new Date(delivery.deliveryDate).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      deliveryChallanNumber: delivery.deliveryChallanNumber || '',
      tempoNumber: delivery.tempoNumber || '',
      numberOfBeamsDelivered: delivery.numberOfBeamsDelivered ?? 0,
      pipeNumbersReturned: returned,
      remarks: delivery.remarks || '',
      allowOverDelivery: false,
    });
    setPipeSearchTerm('');
    setIsModalOpen(true);
    if (oid) {
      setLoadingPipes(true);
      try {
        const outstanding = await SizingService.getOutstandingPipesForOrder(oid);
        const merged = Array.from(new Set([...(Array.isArray(outstanding) ? outstanding : []), ...returned]));
        setAvailablePipes(merged);
      } catch {
        setAvailablePipes(returned);
      } finally {
        setLoadingPipes(false);
      }
    } else {
      setAvailablePipes(returned);
    }
  };

  const togglePipe = (pipe: string) => {
    setFormData((prev) => {
      const exists = prev.pipeNumbersReturned.includes(pipe);
      const newPipes = exists
        ? prev.pipeNumbersReturned.filter((p) => p !== pipe)
        : [...prev.pipeNumbersReturned, pipe];
      return {
        ...prev,
        pipeNumbersReturned: newPipes,
        numberOfBeamsDelivered: newPipes.length > 0 ? newPipes.length : 0,
      };
    });
  };

  const filteredPipes = availablePipes.filter((pipe) =>
    pipe.toLowerCase().includes(pipeSearchTerm.trim().toLowerCase()),
  );

  const handleSelectAllPipes = () => {
    const toSelect = filteredPipes.length > 0 ? filteredPipes : availablePipes;
    setFormData((prev) => {
      const set = new Set([...prev.pipeNumbersReturned, ...toSelect]);
      const newPipes = Array.from(set);
      return {
        ...prev,
        pipeNumbersReturned: newPipes,
        numberOfBeamsDelivered: newPipes.length > 0 ? newPipes.length : 0,
      };
    });
  };

  const handleClearPipeSelection = () => {
    setFormData((prev) => ({
      ...prev,
      pipeNumbersReturned: [],
      numberOfBeamsDelivered: 0,
    }));
  };

  const removePipe = (pipe: string) => {
    setFormData((prev) => {
      const newPipes = prev.pipeNumbersReturned.filter((p) => p !== pipe);
      return {
        ...prev,
        pipeNumbersReturned: newPipes,
        numberOfBeamsDelivered: newPipes.length > 0 ? newPipes.length : 0,
      };
    });
  };

  const selectedOrder = orders.find((o) => o._id === formData.orderId);
  const selectedPartyName =
    (selectedOrder && typeof selectedOrder.partyId === 'object' && selectedOrder.partyId !== null && (selectedOrder.partyId as any).name) ||
    (selectedOrder as any)?.partyName ||
    (selectedOrder as any)?.partyNameSnapshot ||
    String(selectedOrder?.partyId || '—');

  const pendingBeams = selectedOrder
    ? Math.max(0, selectedOrder.numberOfBeams - selectedOrder.totalBeamsDelivered)
    : 0;

  const editingDelivery = editingDeliveryId
    ? deliveries.find((d) => d._id === editingDeliveryId)
    : undefined;
  const effectivePendingBeams = pendingBeams + (editingDelivery?.numberOfBeamsDelivered || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.orderId) {
      setFormError('Please select a Sizing Order');
      return;
    }
    if (!formData.deliveryChallanNumber.trim()) {
      setFormError('Delivery Challan Number is required');
      return;
    }
    if (!formData.tempoNumber.trim()) {
      setFormError('Tempo Number is required');
      return;
    }

    const beamsCount = Number(formData.numberOfBeamsDelivered);
    if (isNaN(beamsCount) || beamsCount < 0) {
      setFormError('Number of beams delivered must be a valid number');
      return;
    }

    if (formData.pipeNumbersReturned.length === 0 && beamsCount <= 0) {
      setFormError('Please either select returned pipes or enter number of beams delivered (at least 1)');
      return;
    }

    if (selectedOrder && beamsCount > effectivePendingBeams && !formData.allowOverDelivery) {
      setFormError(
        `Delivered beams (${beamsCount}) exceeds pending beams (${effectivePendingBeams}) for Order ${selectedOrder.orderNumber}. Check "Authorize Over-Delivery" below to proceed.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const finalBeamsDelivered =
        formData.pipeNumbersReturned.length > 0
          ? formData.pipeNumbersReturned.length
          : beamsCount;

      if (editingDeliveryId) {
        await SizingService.updateDelivery(editingDeliveryId, {
          deliveryDate: formData.deliveryDate,
          deliveryChallanNumber: formData.deliveryChallanNumber.trim(),
          tempoNumber: formData.tempoNumber.trim().toUpperCase(),
          numberOfBeamsDelivered: finalBeamsDelivered,
          pipeNumbersReturned: formData.pipeNumbersReturned,
          remarks: formData.remarks.trim(),
          allowOverDelivery: formData.allowOverDelivery,
        });
      } else {
        await SizingService.createDelivery({
          orderId: formData.orderId,
          deliveryDate: formData.deliveryDate,
          deliveryChallanNumber: formData.deliveryChallanNumber.trim(),
          tempoNumber: formData.tempoNumber.trim().toUpperCase(),
          numberOfBeamsDelivered: finalBeamsDelivered,
          pipeNumbersReturned: formData.pipeNumbersReturned,
          remarks: formData.remarks.trim(),
          allowOverDelivery: formData.allowOverDelivery,
        });
      }

      setIsModalOpen(false);
      setEditingDeliveryId(null);
      fetchData();
    } catch (err: any) {
      setFormError(
        err?.response?.data?.message ||
          err.message ||
          (editingDeliveryId ? 'Failed to update delivery' : 'Failed to record delivery'),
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
            <PackageCheck className="w-6 h-6 text-emerald-400" />
            Sized Beam Delivery Management
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Record returned sized beams, return pipe tracking, and delivery challan details.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-md shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          Receive Sized Beams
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
            placeholder="Search Delivery Challan #, Tempo #, Remarks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 bg-slate-800/80 border border-slate-700 rounded-md text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-400"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2" />
        </form>

        <div className="relative flex-1">
          <input
            type="text"
            placeholder="Search returned pipe number (e.g. 40, 41)..."
            value={pipeSearch}
            onChange={(e) => setPipeSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 bg-slate-800/80 border border-slate-700 rounded-md text-xs text-white placeholder-slate-400 font-mono focus:outline-none focus:ring-1 focus:ring-emerald-400"
          />
          <Disc className="w-4 h-4 text-slate-400 absolute left-2.5 top-2" />
        </div>

        <ViewModeToggle mode={viewMode} onChange={setViewMode} className="w-full sm:w-auto justify-center" />
      </div>

      {/* Deliveries Table / Card View */}
      {viewMode === 'card' ? (
        loading ? (
          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-8 text-center text-slate-400 text-xs">
            Loading sized beam deliveries...
          </div>
        ) : !Array.isArray(deliveries) || deliveries.length === 0 ? (
          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-8 text-center text-slate-400 text-xs">
            No sized beam deliveries received yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {deliveries.map((d) => {
              const partyName =
                (typeof d.partyId === 'object' && d.partyId !== null && (d.partyId as any).name) ||
                (d as any).partyName ||
                String(d.partyId || '—');
              const orderNum =
                (typeof d.orderId === 'object' && d.orderId !== null && (d.orderId as any).orderNumber) ||
                (d as any).orderNumber ||
                String(d.orderId || '—');

              return (
                <div
                  key={d._id}
                  className="rounded-xl bg-slate-900/90 border border-slate-800 p-4 space-y-3 shadow-sm hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono font-bold text-sm text-indigo-400">{orderNum}</div>
                      <div className="text-xs font-medium text-white mt-0.5">
                        {partyName} · <span className="text-slate-400">{formatDateDDMMYY(d.deliveryDate)}</span>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-mono">
                      {d.numberOfBeamsDelivered} beams
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-xs font-mono">
                    <div>
                      <span className="block text-[10px] font-sans uppercase text-slate-500">Challan #</span>
                      <span className="text-slate-200">{d.deliveryChallanNumber}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-sans uppercase text-slate-500">Tempo #</span>
                      <span className="text-slate-200 uppercase">{d.tempoNumber}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-sans uppercase text-slate-500">Length</span>
                      <span className="text-slate-100 font-bold">
                        {d.lengthReceivedMeters && d.lengthReceivedMeters > 0 ? `${d.lengthReceivedMeters.toLocaleString()} m` : '—'}
                      </span>
                    </div>
                  </div>

                  {d.pipeNumbersReturned && d.pipeNumbersReturned.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {d.pipeNumbersReturned.map((num) => (
                        <span
                          key={num}
                          className="px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-800/50 text-[10px] font-mono text-emerald-300"
                        >
                          #{num}
                        </span>
                      ))}
                    </div>
                  )}

                  {d.remarks && <p className="text-[11px] text-slate-400 italic">{d.remarks}</p>}

                  <div className="pt-2 border-t border-slate-800 flex justify-end">
                    <button
                      type="button"
                      onClick={() => void openEditModal(d)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-700 text-xs font-semibold text-slate-300 hover:text-emerald-300 hover:bg-slate-800 transition-colors cursor-pointer"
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
                <th className="px-4 py-3 text-center">Beams Delivered</th>
                <th className="px-4 py-3 text-right">Length (Mtr)</th>
                <th className="px-4 py-3">Pipes Returned</th>
                <th className="px-4 py-3">Remarks</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                    Loading sized beam deliveries...
                  </td>
                </tr>
              ) : !Array.isArray(deliveries) || deliveries.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                    No sized beam deliveries received yet.
                  </td>
                </tr>
              ) : (
                deliveries.map((d) => {
                  const partyName =
                    (typeof d.partyId === 'object' && d.partyId !== null && (d.partyId as any).name) ||
                    (d as any).partyName ||
                    String(d.partyId || '—');
                  const orderNum =
                    (typeof d.orderId === 'object' && d.orderId !== null && (d.orderId as any).orderNumber) ||
                    (d as any).orderNumber ||
                    String(d.orderId || '—');

                  return (
                    <tr key={d._id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap">
                        {formatDateDDMMYY(d.deliveryDate)}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-indigo-400">
                        {orderNum}
                      </td>
                      <td className="px-4 py-3 font-medium text-white">{partyName}</td>
                      <td className="px-4 py-3 font-mono text-slate-200">{d.deliveryChallanNumber}</td>
                      <td className="px-4 py-3 font-mono text-slate-200 uppercase">{d.tempoNumber}</td>
                      <td className="px-4 py-3 text-center font-bold text-emerald-400">
                        {d.numberOfBeamsDelivered}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-100">
                        {d.lengthReceivedMeters && d.lengthReceivedMeters > 0
                          ? `${d.lengthReceivedMeters.toLocaleString()} m`
                          : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {d.pipeNumbersReturned && d.pipeNumbersReturned.length > 0 ? (
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {d.pipeNumbersReturned.map((num) => (
                              <span
                                key={num}
                                className="px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-800/50 text-[10px] font-mono text-emerald-300"
                              >
                                #{num}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-500 italic">None returned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-400 text-[11px]">{d.remarks || '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void openEditModal(d)}
                          title="Edit Delivery"
                          className="p-1.5 rounded border border-slate-800 text-slate-400 hover:text-emerald-300 hover:bg-slate-800 transition-colors cursor-pointer"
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

      {/* Receive Beams Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-emerald-400" />
                {editingDeliveryId ? 'Edit Sized Beam Delivery' : 'Record Sized Beam Delivery'}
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
                  value={formData.orderId}
                  onChange={(e) => handleOrderChange(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-md text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-400"
                >
                  <option value="">-- Select Sizing Order --</option>
                  {orders
                    .filter((o) => o.status !== 'COMPLETED' && o.status !== 'CANCELLED')
                    .map((o) => {
                      const pName =
                        (typeof o.partyId === 'object' && o.partyId !== null && (o.partyId as any).name) ||
                        (o as any).partyName ||
                        (o as any).partyNameSnapshot ||
                        String(o.partyId);
                      const rem = Math.max(0, o.numberOfBeams - o.totalBeamsDelivered);
                      return (
                        <option key={o._id} value={o._id}>
                          {o.orderNumber} — {pName} ({o.itemName}, {rem} beams pending)
                        </option>
                      );
                    })}
                </select>
              </div>

              {/* Auto-filled details */}
              {selectedOrder && (
                <div className="p-3 rounded-lg bg-slate-800/60 border border-slate-700/60 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="text-slate-400 block text-[10px]">Sizing Company:</span>
                    <span className="font-semibold text-white truncate block" title={selectedPartyName}>
                      {selectedPartyName}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Total Ordered:</span>
                    <span className="font-semibold text-white">{selectedOrder.numberOfBeams} beams</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Already Received:</span>
                    <span className="font-semibold text-emerald-400">{selectedOrder.totalBeamsDelivered} beams</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Pending Delivery:</span>
                    <span className="font-bold text-purple-400">{pendingBeams} beams</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Delivery Date <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.deliveryDate}
                    onChange={(e) => setFormData({ ...formData, deliveryDate: e.target.value })}
                    className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-md text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Delivery Challan # <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. DEL-501"
                    value={formData.deliveryChallanNumber}
                    onChange={(e) => setFormData({ ...formData, deliveryChallanNumber: e.target.value })}
                    className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-md text-xs text-white uppercase focus:outline-none focus:ring-1 focus:ring-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tempo Number <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="GJ-05-5678"
                    value={formData.tempoNumber}
                    onChange={(e) => setFormData({ ...formData, tempoNumber: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-md text-xs text-white uppercase focus:outline-none focus:ring-1 focus:ring-emerald-400"
                  />
                </div>
              </div>

              {/* Searchable Multi-Select Pipe Picker for Returned Pipes */}
              <div className="space-y-2 border border-slate-700/80 rounded-lg p-3.5 bg-slate-950/60">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-200">
                      Select Pipes Being Returned <span className="text-[11px] font-normal text-slate-400">(Optional)</span>
                    </label>
                    <p className="text-[11px] text-slate-400">
                      Pipes currently outstanding with sizing party under this order
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      {formData.pipeNumbersReturned.length} {formData.pipeNumbersReturned.length === 1 ? 'Pipe' : 'Pipes'} Selected
                    </span>
                  </div>
                </div>

                {/* Search & Actions Bar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search pipe number (e.g. 42)..."
                      value={pipeSearchTerm}
                      onChange={(e) => setPipeSearchTerm(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 bg-slate-900 border border-slate-700 rounded-md text-xs text-white placeholder-slate-500 font-mono focus:outline-none focus:ring-1 focus:ring-emerald-400"
                    />
                    {pipeSearchTerm && (
                      <button
                        type="button"
                        onClick={() => setPipeSearchTerm('')}
                        className="absolute right-2.5 top-2 text-slate-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={handleSelectAllPipes}
                      disabled={availablePipes.length === 0}
                      className="px-2.5 py-1 text-[11px] font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded transition-colors disabled:opacity-40"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={handleClearPipeSelection}
                      disabled={formData.pipeNumbersReturned.length === 0}
                      className="px-2.5 py-1 text-[11px] font-medium text-slate-400 hover:text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded transition-colors disabled:opacity-40"
                    >
                      Clear Selection
                    </button>
                  </div>
                </div>

                {/* Selected Chips */}
                {formData.pipeNumbersReturned.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Selected Pipes:</span>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 bg-slate-900/90 border border-slate-800 rounded-md">
                      {formData.pipeNumbersReturned.map((pipe) => (
                        <span
                          key={pipe}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-xs font-mono font-semibold border border-emerald-500/40"
                        >
                          #{pipe}
                          <button
                            type="button"
                            onClick={() => removePipe(pipe)}
                            className="text-emerald-300 hover:text-white transition-colors"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Selectable Pipes Grid/List */}
                <div className="mt-2">
                  {loadingPipes ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      Loading outstanding pipes for this order...
                    </div>
                  ) : availablePipes.length === 0 ? (
                    <div className="py-5 text-center text-xs text-slate-400 bg-slate-900/40 rounded border border-dashed border-slate-800">
                      <Disc className="w-5 h-5 text-slate-500 mx-auto mb-1.5 opacity-60" />
                      <span className="font-medium text-slate-300">No Pipes Available for Return</span>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        All issued pipes for this order have been returned, or no empty pipes were issued yet.
                      </p>
                    </div>
                  ) : filteredPipes.length === 0 ? (
                    <div className="py-4 text-center text-xs text-slate-400 bg-slate-900/40 rounded border border-slate-800">
                      No pipes match "{pipeSearchTerm}".
                    </div>
                  ) : (
                    <div className="max-h-48 overflow-y-auto border border-slate-800 rounded-md bg-slate-900/60 p-2 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                      {filteredPipes.map((pipe) => {
                        const isSelected = formData.pipeNumbersReturned.includes(pipe);
                        return (
                          <label
                            key={pipe}
                            className={`flex items-center gap-2 p-2 rounded cursor-pointer text-xs font-mono select-none transition-colors border ${
                              isSelected
                                ? 'bg-emerald-950/70 border-emerald-700/60 text-emerald-300'
                                : 'bg-slate-800/60 border-slate-700/50 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => togglePipe(pipe)}
                              className="rounded border-slate-600 text-emerald-500 focus:ring-emerald-400 bg-slate-900 w-3.5 h-3.5"
                            />
                            <span className="font-semibold">Pipe #{pipe}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Number of Beams Delivered (Auto-calculated from selected pipes) */}
              <div className="p-3.5 rounded-lg bg-slate-950/70 border border-slate-800 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <label className="block text-xs font-semibold text-slate-200">
                    Number of Beams Delivered <span className="text-red-400">*</span>
                  </label>
                  {formData.pipeNumbersReturned.length > 0 ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded">
                      <Lock className="w-3 h-3 text-emerald-400" />
                      Auto-calculated from selected pipes ({formData.pipeNumbersReturned.length} {formData.pipeNumbersReturned.length === 1 ? 'pipe' : 'pipes'})
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400 font-normal">
                      Manual entry (no pipes selected)
                    </span>
                  )}
                </div>

                <div className="relative">
                  <input
                    type="number"
                    required
                    min={formData.pipeNumbersReturned.length > 0 ? 1 : 0}
                    readOnly={formData.pipeNumbersReturned.length > 0}
                    placeholder={formData.pipeNumbersReturned.length > 0 ? String(formData.pipeNumbersReturned.length) : '0'}
                    value={formData.numberOfBeamsDelivered}
                    onChange={(e) => {
                      if (formData.pipeNumbersReturned.length === 0) {
                        setFormData({ ...formData, numberOfBeamsDelivered: e.target.value });
                      }
                    }}
                    className={`w-full px-3 py-2 border rounded-md text-sm font-bold transition-colors ${
                      formData.pipeNumbersReturned.length > 0
                        ? 'bg-slate-900 border-emerald-600/50 text-emerald-300 cursor-not-allowed select-none'
                        : 'bg-slate-800 border-slate-700 text-white focus:outline-none focus:ring-1 focus:ring-emerald-400'
                    }`}
                  />
                  <div className="absolute right-3 top-2.5 flex items-center gap-1.5 pointer-events-none">
                    <span className="text-xs font-semibold text-slate-400">
                      {Number(formData.numberOfBeamsDelivered) === 1 ? 'Beam' : 'Beams'}
                    </span>
                  </div>
                </div>

                <div className="text-[11px] text-slate-400 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 pt-0.5">
                  <span>
                    {formData.pipeNumbersReturned.length > 0
                      ? `1 beam per returned pipe = ${formData.pipeNumbersReturned.length} ${formData.pipeNumbersReturned.length === 1 ? 'beam' : 'beams'}`
                      : 'Enter delivered beams manually if beams are received without returning empty pipes'}
                  </span>
                  {selectedOrder && (
                    <span className="text-slate-400 shrink-0">
                      Pending for order: <strong className="text-purple-400">{pendingBeams} beams</strong>
                    </span>
                  )}
                </div>
              </div>

              {/* Over-delivery Warning & Checkbox */}
              {selectedOrder && Number(formData.numberOfBeamsDelivered) > pendingBeams && (
                <div className="p-3 rounded-lg bg-amber-950/60 border border-amber-700/60 text-amber-200 text-xs space-y-2">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-amber-400" />
                    Over-Delivery Warning
                  </div>
                  <div>
                    Delivered beams ({formData.numberOfBeamsDelivered}) exceed remaining beams ({pendingBeams}) for this order.
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer pt-1 text-white font-medium">
                    <input
                      type="checkbox"
                      checked={formData.allowOverDelivery}
                      onChange={(e) => setFormData({ ...formData, allowOverDelivery: e.target.checked })}
                      className="rounded border-slate-700 text-amber-500 focus:ring-amber-400 bg-slate-900"
                    />
                    <span>Authorize Over-Delivery of Sized Beams</span>
                  </label>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Remarks</label>
                <input
                  type="text"
                  placeholder="Beam quality inspection, driver name..."
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-md text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-400"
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
                  className="px-5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-md transition-colors disabled:opacity-50"
                >
                  {submitting
                    ? editingDeliveryId
                      ? 'Saving Changes...'
                      : 'Recording...'
                    : editingDeliveryId
                      ? 'Save Changes'
                      : 'Record Sized Beam Delivery'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SizedBeamDeliveryPage;
