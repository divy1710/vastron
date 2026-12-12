import React, { useState, useEffect } from 'react';
import {
  Send,
  Plus,
  Search,
  Trash2,
  Edit2,
  Eye,
  RefreshCw,
  X,
  PlusCircle,
  MinusCircle,
  AlertTriangle,
  Download,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { TfoService } from '../services/tfo.service';
import { exportSingleDeliveryPDF, exportSingleReceiptPDF } from '../utils/tfo-export';
import type { TFODelivery, TFOParty, TFODeliveryItem } from '../types/tfo.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';

export const TfoDeliveryPage: React.FC = () => {
  const { user } = useAuth();
  const [deliveries, setDeliveries] = useState<TFODelivery[]>([]);
  const [parties, setParties] = useState<TFOParty[]>([]);
  const [selectedPartyId, setSelectedPartyId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [downloadingDeliveryId, setDownloadingDeliveryId] = useState<string | null>(null);
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<string | null>(null);

  // Delivery Modal state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingDelivery, setEditingDelivery] = useState<TFODelivery | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Form state
  const [partyId, setPartyId] = useState<string>('');
  const [deliveryDate, setDeliveryDate] = useState<string>(
    new Date().toISOString().split('T')[0],
  );
  const [items, setItems] = useState<TFODeliveryItem[]>([
    { yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, weightKg: 1000 },
  ]);
  const [emptyRollsGiven, setEmptyRollsGiven] = useState<number>(2000);
  const [shortagePercentage, setShortagePercentage] = useState<number | ''>(0);
  const [vehicleNumber, setVehicleNumber] = useState<string>('');
  const [challanNumber, setChallanNumber] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');
  const [editReason, setEditReason] = useState<string>('');

  // View Details Modal
  const [detailModalOpen, setDetailModalOpen] = useState<boolean>(false);
  const [activeDelivery, setActiveDelivery] = useState<any | null>(null);

  // Delete modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState<boolean>(false);
  const [deliveryToDelete, setDeliveryToDelete] = useState<TFODelivery | null>(null);
  const [deleteReason, setDeleteReason] = useState<string>('');

  const fetchDeliveries = async () => {
    try {
      setLoading(true);
      const [delData, partyData] = await Promise.all([
        TfoService.getDeliveries({
          partyId: selectedPartyId || undefined,
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          search: search || undefined,
        }),
        TfoService.getParties({ activeOnly: true }),
      ]);
      setDeliveries(delData.items);
      setParties(partyData);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to fetch deliveries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeliveries();
  }, [selectedPartyId, statusFilter, search]);

  const handleAddItem = () => {
    setItems([
      ...items,
      { yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, weightKg: 500 },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) {
      toast.error('Delivery must contain at least one yarn item');
      return;
    }
    setItems(items.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: keyof TFODeliveryItem, value: any) => {
    const updated = [...items];
    (updated[index] as any)[field] = value;
    setItems(updated);
  };

  const totalCalculatedWeight = Math.round(
    items.reduce((sum, item) => sum + (Number(item.weightKg) || 0), 0) * 1000,
  ) / 1000;

  const handleOpenCreate = () => {
    setEditingDelivery(null);
    const defParty = parties.length > 0 ? parties[0] : null;
    setPartyId(defParty ? defParty._id : '');
    setDeliveryDate(new Date().toISOString().split('T')[0]);
    setItems([{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, weightKg: 1000 }]);
    setEmptyRollsGiven(2000);
    setShortagePercentage(defParty?.shortagePercentage ?? 0);
    setVehicleNumber('');
    setChallanNumber('');
    setRemarks('');
    setEditReason('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (d: TFODelivery) => {
    setEditingDelivery(d);
    setPartyId(d.partyId?._id || d.partyId);
    setDeliveryDate(
      d.deliveryDate ? new Date(d.deliveryDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
    );
    setItems(
      d.items && d.items.length > 0
        ? d.items.map((i) => ({ ...i }))
        : [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, weightKg: 1000 }],
    );
    setEmptyRollsGiven(d.emptyRollsGiven || 0);
    setShortagePercentage(d.shortagePercentage ?? d.partyId?.shortagePercentage ?? 0);
    setVehicleNumber(d.vehicleNumber || '');
    setChallanNumber(d.challanNumber || '');
    setRemarks(d.remarks || '');
    setEditReason('');
    setIsModalOpen(true);
  };

  const handleSaveDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyId) {
      toast.error('Please select a TFO Party');
      return;
    }
    if (totalCalculatedWeight <= 0) {
      toast.error('Total delivery weight must be greater than 0');
      return;
    }

    try {
      setSubmitting(true);
      const parsedShortage = shortagePercentage === '' ? 0 : Number(shortagePercentage);
      if (editingDelivery) {
        if (editingDelivery.receivedWeightKg && totalCalculatedWeight < editingDelivery.receivedWeightKg) {
          toast.error(
            `Cannot reduce delivery weight to ${totalCalculatedWeight} KG because ${editingDelivery.receivedWeightKg} KG has already been received against it.`,
          );
          setSubmitting(false);
          return;
        }

        await TfoService.updateDelivery(editingDelivery._id, {
          partyId,
          deliveryDate,
          items,
          emptyRollsGiven,
          shortagePercentage: parsedShortage,
          vehicleNumber,
          challanNumber,
          remarks,
          reason: editReason.trim() || 'Delivery details updated',
        });
        toast.success(`Delivery ${editingDelivery.deliveryNumber} updated successfully`);
      } else {
        await TfoService.createDelivery({
          partyId,
          deliveryDate,
          items,
          emptyRollsGiven,
          shortagePercentage: parsedShortage,
          vehicleNumber,
          challanNumber,
          remarks,
        });
        toast.success('Yarn delivery recorded successfully');
      }

      setIsModalOpen(false);
      setEditingDelivery(null);
      fetchDeliveries();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save delivery');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewDetails = async (deliveryId: string) => {
    try {
      const data = await TfoService.getDeliveryById(deliveryId);
      setActiveDelivery(data);
      setDetailModalOpen(true);
    } catch (err: any) {
      toast.error('Failed to load delivery details');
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

  const handleDeletePrompt = (delivery: TFODelivery) => {
    setDeliveryToDelete(delivery);
    setDeleteReason('');
    setDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deliveryToDelete) return;
    if (!deleteReason.trim() || deleteReason.trim().length < 3) {
      toast.error('Please provide a valid reason (min 3 chars)');
      return;
    }

    try {
      await TfoService.deleteDelivery(deliveryToDelete._id, deleteReason);
      toast.success('Delivery deleted successfully');
      setDeleteModalOpen(false);
      fetchDeliveries();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to delete delivery');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-slate-900/80 p-4 sm:p-5 rounded-xl border border-slate-800 space-y-4">
        {/* Row 1: Title & Primary Action */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-white flex items-center gap-2 tracking-tight">
              <Send className="w-5 h-5 text-cyan-400 shrink-0" />
              <span>Yarn Delivery to TFO</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Record raw yarn sent for twisting, specifications, and monitor pending yarn balances
            </p>
          </div>

          <button
            onClick={handleOpenCreate}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-cyan-600/20 transition-all shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Delivery</span>
          </button>
        </div>

        {/* Row 2: Search & Filter Toolbar */}
        <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 flex-1 w-full sm:w-auto">
            <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search delivery / challan..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg pl-8 pr-3 py-2 focus:ring-1 focus:ring-cyan-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
              <select
                value={selectedPartyId}
                onChange={(e) => setSelectedPartyId(e.target.value)}
                className="w-full sm:w-auto bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 sm:min-w-[160px] focus:ring-1 focus:ring-cyan-500 focus:outline-none"
              >
                <option value="">All Parties</option>
                {parties.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full sm:w-auto bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 sm:min-w-[140px] focus:ring-1 focus:ring-cyan-500 focus:outline-none"
              >
                <option value="ALL">All Status</option>
                <option value="OPEN">Open</option>
                <option value="PARTIALLY_RECEIVED">Partially Received</option>
                <option value="CLOSED">Closed</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
            {(search || selectedPartyId || statusFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedPartyId('');
                  setStatusFilter('ALL');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/70 text-xs font-medium transition-colors shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}

            <ViewModeToggle mode={viewMode} onChange={setViewMode} className="w-full sm:w-auto justify-center shrink-0" />
          </div>
        </div>
      </div>

      {/* Deliveries Table / Card View */}
      {viewMode === 'card' ? (
        loading ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500 text-xs">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
            Loading deliveries...
          </div>
        ) : deliveries.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500 text-xs">
            No deliveries recorded. Click "New Delivery" to create one.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {deliveries.map((d) => (
              <div
                key={d._id}
                className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 shadow-sm hover:border-slate-700 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold text-sm text-cyan-400">{d.deliveryNumber}</div>
                    <div className="text-xs font-medium text-white mt-0.5">
                      {d.partyId?.name || 'Party'} · <span className="text-slate-400">{formatDateDDMMYY(d.deliveryDate)}</span>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      d.status === 'CLOSED'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : d.status === 'PARTIALLY_RECEIVED'
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {d.status}
                  </span>
                </div>

                <div className="text-[11px] text-slate-400 truncate">
                  {d.items.map((i) => `${i.yarnQuality} ${i.denier}D @ ${i.requiredTpm} TPM`).join(', ')}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-xs font-mono">
                  <div>
                    <span className="block text-[10px] font-sans uppercase text-slate-500">Delivered</span>
                    <span className="font-bold text-slate-200">{Number(d.totalWeightKg || 0).toLocaleString('en-IN')} KG</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-sans uppercase text-slate-500">Received</span>
                    <span className="font-bold text-emerald-400">{(d.receivedWeightKg || 0).toLocaleString('en-IN')} KG</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-sans uppercase text-slate-500">Pending (w/ Sh.)</span>
                    <span className="font-bold text-amber-300">
                      {(d.pendingWithShortageKg ?? d.pendingWeightKg ?? (d.totalWeightKg - (d.receivedWeightKg || 0))).toLocaleString('en-IN')} KG
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="font-mono">Rolls: {d.emptyRollsGiven} · Sh: {d.shortagePercentage ?? 0}%</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleDownloadDeliveryPdf(d)}
                      disabled={downloadingDeliveryId === d._id}
                      className="p-1.5 bg-slate-800 hover:bg-cyan-500/20 text-slate-400 hover:text-cyan-300 rounded transition-colors"
                      title="Download Delivery Challan PDF"
                    >
                      {downloadingDeliveryId === d._id ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                      ) : (
                        <Download className="w-3.5 h-3.5 text-cyan-400" />
                      )}
                    </button>
                    <button
                      onClick={() => handleViewDetails(d._id)}
                      className="p-1.5 bg-slate-800 hover:bg-cyan-500/20 text-slate-400 hover:text-cyan-300 rounded transition-colors"
                      title="View Details & Receipts"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleOpenEdit(d)}
                      className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded transition-colors"
                      title="Edit Delivery"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeletePrompt(d)}
                      className="p-1.5 bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded transition-colors"
                      title="Delete Delivery"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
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
                <th className="px-4 py-3">Delivery No</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">TFO Party</th>
                <th className="px-4 py-3">Items Spec</th>
                <th className="px-4 py-3 text-right">Delivered KG</th>
                <th className="px-4 py-3 text-center">Shortage %</th>
                <th className="px-4 py-3 text-right">Received KG</th>
                <th className="px-4 py-3 text-right text-cyan-400">Without Shortage</th>
                <th className="px-4 py-3 text-right text-amber-300">With Shortage</th>
                <th className="px-4 py-3 text-right">Rolls Ref</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={12} className="text-center py-8 text-slate-500">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
                    Loading deliveries...
                  </td>
                </tr>
              ) : deliveries.length === 0 ? (
                <tr>
                  <td colSpan={12} className="text-center py-8 text-slate-500">
                    No deliveries recorded. Click "New Delivery" to create one.
                  </td>
                </tr>
              ) : (
                deliveries.map((d) => (
                  <tr key={d._id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-cyan-400">
                      <div>{d.deliveryNumber}</div>
                      {d.challanNumber && (
                        <div className="text-[10px] text-slate-500 font-sans">
                          Ch: {d.challanNumber}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      {formatDateDDMMYY(d.deliveryDate)}
                    </td>
                    <td className="px-4 py-3 font-medium text-white">
                      {d.partyId?.name || 'Party'}
                    </td>
                    <td className="px-4 py-3 text-slate-300 max-w-xs truncate">
                      {d.items
                        .map((i) => `${i.yarnQuality} ${i.denier}D @ ${i.requiredTpm} TPM`)
                        .join(', ')}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-200 font-medium font-mono">
                      {Number(d.totalWeightKg || 0).toLocaleString('en-IN')} KG
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                        {d.shortagePercentage !== undefined ? `${d.shortagePercentage}%` : '0%'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-emerald-400 font-medium font-mono">
                      {(d.receivedWeightKg || 0).toLocaleString('en-IN')} KG
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-cyan-400 font-mono">
                      {(d.pendingWithoutShortageKg ?? d.pendingWeightKg ?? (d.totalWeightKg - (d.receivedWeightKg || 0))).toLocaleString('en-IN')} KG
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-amber-300 font-mono">
                      {(d.pendingWithShortageKg ?? d.pendingWeightKg ?? (d.totalWeightKg - (d.receivedWeightKg || 0))).toLocaleString('en-IN')} KG
                    </td>
                    <td className="px-4 py-3 text-right text-slate-300 font-mono">
                      {d.emptyRollsGiven}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          d.status === 'CLOSED'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : d.status === 'PARTIALLY_RECEIVED'
                              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleDownloadDeliveryPdf(d)}
                          disabled={downloadingDeliveryId === d._id}
                          className="p-1.5 bg-slate-800 hover:bg-cyan-500/20 text-slate-400 hover:text-cyan-300 rounded transition-colors"
                          title="Download Delivery Challan PDF"
                        >
                          {downloadingDeliveryId === d._id ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                          ) : (
                            <Download className="w-3.5 h-3.5 text-cyan-400" />
                          )}
                        </button>
                        <button
                          onClick={() => handleViewDetails(d._id)}
                          className="p-1.5 bg-slate-800 hover:bg-cyan-500/20 text-slate-400 hover:text-cyan-300 rounded transition-colors"
                          title="View Details & Receipts"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(d)}
                          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded transition-colors"
                          title="Edit Delivery"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeletePrompt(d)}
                          className="p-1.5 bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded transition-colors"
                          title="Delete Delivery"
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

      {/* New Delivery Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl relative overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Send className="w-4 h-4 text-cyan-400" />
                <span>
                  {editingDelivery
                    ? `Edit Yarn Delivery: ${editingDelivery.deliveryNumber}`
                    : 'Record Yarn Delivery to TFO'}
                </span>
                {editingDelivery && (
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded font-medium ${
                      editingDelivery.status === 'CLOSED'
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : editingDelivery.status === 'PARTIALLY_RECEIVED'
                          ? 'bg-cyan-500/20 text-cyan-400'
                          : 'bg-amber-500/20 text-amber-400'
                    }`}
                  >
                    {editingDelivery.status}
                  </span>
                )}
              </h3>
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingDelivery(null);
                }}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDelivery} className="flex-1 overflow-y-auto p-5 space-y-4">
              {editingDelivery && (editingDelivery.receivedWeightKg || 0) > 0 && (
                <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-lg p-2.5 text-xs text-cyan-300 flex items-center justify-between">
                  <span>
                    Material Received Against Delivery:{' '}
                    <strong>{editingDelivery.receivedWeightKg} KG</strong> ({editingDelivery.receivedRolls} Rolls)
                  </span>
                  <span>
                    Min Allowed Weight: <strong>{editingDelivery.receivedWeightKg} KG</strong>
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    TFO Party <span className="text-rose-400">*</span>
                    {editingDelivery && (editingDelivery.receivedWeightKg || 0) > 0 && (
                      <span className="text-[10px] text-slate-500 ml-1 font-normal">(Locked - receipts exist)</span>
                    )}
                  </label>
                  <select
                    required
                    disabled={Boolean(editingDelivery && (editingDelivery.receivedWeightKg || 0) > 0)}
                    value={partyId}
                    onChange={(e) => {
                      const newPartyId = e.target.value;
                      setPartyId(newPartyId);
                      const foundParty = parties.find((p) => p._id === newPartyId);
                      if (foundParty && !editingDelivery) {
                        setShortagePercentage(foundParty.shortagePercentage ?? 0);
                      }
                    }}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-cyan-500 focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <option value="">Select TFO Job Worker</option>
                    {parties.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Delivery Date <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Items Section */}
              <div className="border border-slate-800 rounded-lg p-3 bg-slate-950/40 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
                    Yarn Items (Quality, Denier, TPM, Weight)
                  </span>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300 font-semibold"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                </div>

                {items.map((item, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-900/60 p-2.5 rounded-lg border border-slate-800"
                  >
                    <div className="sm:col-span-4">
                      <label className="block text-[10px] text-slate-400 mb-0.5">Quality</label>
                      <input
                        type="text"
                        required
                        value={item.yarnQuality}
                        onChange={(e) => handleItemChange(index, 'yarnQuality', e.target.value)}
                        placeholder="e.g. Nylon, Polyester"
                        className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] text-slate-400 mb-0.5">Denier</label>
                      <input
                        type="number"
                        required
                        min="1"
                        value={item.denier}
                        onChange={(e) => handleItemChange(index, 'denier', Number(e.target.value))}
                        className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white font-mono"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] text-slate-400 mb-0.5">Req. TPM</label>
                      <input
                        type="number"
                        required
                        min="0"
                        value={item.requiredTpm}
                        onChange={(e) =>
                          handleItemChange(index, 'requiredTpm', Number(e.target.value))
                        }
                        className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white font-mono"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] text-slate-400 mb-0.5">Weight (KG)</label>
                      <input
                        type="number"
                        step="0.001"
                        required
                        min="0.01"
                        value={item.weightKg}
                        onChange={(e) =>
                          handleItemChange(index, 'weightKg', Number(e.target.value))
                        }
                        className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-cyan-400 font-bold font-mono"
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-center pt-3 sm:pt-0">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(index)}
                        className="text-slate-500 hover:text-rose-400 transition-colors"
                        title="Remove Item"
                      >
                        <MinusCircle className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}

                <div className="flex justify-between items-center pt-2 px-1 text-xs">
                  <span className="text-slate-400">Total Delivery Weight:</span>
                  <span className="font-bold text-white text-sm font-mono">
                    {totalCalculatedWeight.toLocaleString('en-IN')} KG
                  </span>
                </div>
              </div>

              {/* Extra Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Allowed Shortage (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={shortagePercentage}
                    onChange={(e) =>
                      setShortagePercentage(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    placeholder="e.g. 1.5"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-amber-300 font-mono font-bold focus:ring-1 focus:ring-amber-500 focus:outline-none"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Process loss % allowance (inherited from party)
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Empty Rolls Note / Ref
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={emptyRollsGiven}
                    onChange={(e) => setEmptyRollsGiven(Number(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-300 font-mono focus:ring-1 focus:ring-cyan-500 focus:outline-none"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Rolls belong to TFO party
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Vehicle Number
                  </label>
                  <input
                    type="text"
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                    placeholder="GJ-05-XX-1234"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white uppercase focus:ring-1 focus:ring-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Challan Number
                  </label>
                  <input
                    type="text"
                    value={challanNumber}
                    onChange={(e) => setChallanNumber(e.target.value)}
                    placeholder="CH-98765"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Remarks</label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Notes, delivery instructions, driver details..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-cyan-500 focus:outline-none"
                />
              </div>

              {editingDelivery && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Reason for Modification (Optional)
                  </label>
                  <input
                    type="text"
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    placeholder="e.g. Corrected weight, vehicle number, or roll count"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-cyan-500 focus:outline-none"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingDelivery(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white shadow-md shadow-cyan-600/20"
                >
                  {submitting
                    ? 'Saving...'
                    : editingDelivery
                      ? 'Update Delivery'
                      : 'Save Yarn Delivery'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {detailModalOpen && activeDelivery && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl relative overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span className="font-mono text-cyan-400">{activeDelivery.deliveryNumber}</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    {activeDelivery.status}
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Party: {activeDelivery.partyId?.name} • Date:{' '}
                  {formatDateDDMMYY(activeDelivery.deliveryDate)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadDeliveryPdf(activeDelivery)}
                  disabled={downloadingDeliveryId === activeDelivery._id}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-400 border border-slate-700 rounded-lg text-xs font-semibold transition-colors"
                  title="Download Delivery Challan PDF"
                >
                  {downloadingDeliveryId === activeDelivery._id ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-cyan-400" />
                  )}
                  <span>Export Challan PDF</span>
                </button>
                <button
                  onClick={() => setDetailModalOpen(false)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Summary KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
                  <div className="text-[11px] text-slate-400">Total Delivered</div>
                  <div className="text-base font-bold text-white font-mono mt-1">
                    {Number(activeDelivery.totalWeightKg || 0).toLocaleString('en-IN')} KG
                  </div>
                </div>
                <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
                  <div className="text-[11px] text-slate-400">Total Received</div>
                  <div className="text-base font-bold text-emerald-400 font-mono mt-1">
                    {(activeDelivery.receivedWeightKg || 0).toLocaleString('en-IN')} KG
                  </div>
                </div>
                <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
                  <div className="text-[11px] text-slate-400">Pending (No Shortage)</div>
                  <div className="text-base font-bold text-cyan-400 font-mono mt-1">
                    {(activeDelivery.pendingWithoutShortageKg ?? activeDelivery.pendingWeightKg ?? (activeDelivery.totalWeightKg - (activeDelivery.receivedWeightKg || 0))).toLocaleString('en-IN')} KG
                  </div>
                </div>
                <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
                  <div className="text-[11px] text-slate-400">Shortage Allowed</div>
                  <div className="text-base font-bold text-amber-300 font-mono mt-1">
                    {activeDelivery.shortagePercentage !== undefined ? `${activeDelivery.shortagePercentage}%` : '0%'}
                    <span className="text-[10px] text-slate-400 block font-normal">
                      Loss: {(activeDelivery.allowableShortageKg ?? 0).toLocaleString('en-IN')} KG
                    </span>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
                  <div className="text-[11px] text-slate-400">Pending (With Shortage)</div>
                  <div className="text-base font-bold text-amber-400 font-mono mt-1">
                    {(activeDelivery.pendingWithShortageKg ?? activeDelivery.pendingWeightKg ?? (activeDelivery.totalWeightKg - (activeDelivery.receivedWeightKg || 0))).toLocaleString('en-IN')} KG
                  </div>
                </div>
              </div>

              {/* Items List */}
              <div>
                <h4 className="text-xs font-bold text-slate-300 uppercase mb-2">Delivered Items</h4>
                <div className="border border-slate-800 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="px-3 py-2">Quality</th>
                        <th className="px-3 py-2">Denier</th>
                        <th className="px-3 py-2">Required TPM</th>
                        <th className="px-3 py-2 text-right">Weight</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {activeDelivery.items?.map((it: any, idx: number) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 text-white font-medium">{it.yarnQuality}</td>
                          <td className="px-3 py-2 text-slate-300">{it.denier}D</td>
                          <td className="px-3 py-2 text-slate-300">{it.requiredTpm} TPM</td>
                          <td className="px-3 py-2 text-right text-cyan-400 font-mono font-bold">
                            {it.weightKg} KG
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Linked Receipts */}
              <div>
                <h4 className="text-xs font-bold text-slate-300 uppercase mb-2">
                  Receipts Against This Delivery ({activeDelivery.receipts?.length || 0})
                </h4>
                {activeDelivery.receipts?.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3 text-center border border-slate-800/60 rounded-lg">
                    No receipts recorded yet against this delivery.
                  </p>
                ) : (
                  <div className="border border-slate-800 rounded-lg overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="px-3 py-2">Receipt No</th>
                          <th className="px-3 py-2">Date</th>
                          <th className="px-3 py-2 text-right">Weight (KG)</th>
                          <th className="px-3 py-2 text-right">Finished Rolls</th>
                          <th className="px-3 py-2 text-right">Empty Rolls Ret</th>
                          <th className="px-3 py-2 text-right">Slip PDF</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {activeDelivery.receipts?.map((rc: any) => (
                          <tr key={rc._id}>
                            <td className="px-3 py-2 font-mono text-emerald-400 font-bold">
                              {rc.receiptNumber}
                            </td>
                            <td className="px-3 py-2 text-slate-300">
                              {formatDateDDMMYY(rc.receiptDate)}
                            </td>
                            <td className="px-3 py-2 text-right text-white font-medium">
                              {rc.totalWeightKg} KG
                            </td>
                            <td className="px-3 py-2 text-right text-slate-300">
                              {rc.finishedRolls}
                            </td>
                            <td className="px-3 py-2 text-right text-amber-400">
                              {rc.emptyRollsReturned}
                            </td>
                            <td className="px-3 py-2 text-right">
                              <button
                                type="button"
                                onClick={() => handleDownloadReceiptPdf(rc)}
                                disabled={downloadingReceiptId === rc._id}
                                className="inline-flex items-center gap-1 px-2 py-1 bg-slate-800 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-400 border border-slate-700 rounded text-[10px] font-semibold transition-colors"
                                title="Download Material Receipt Slip PDF"
                              >
                                {downloadingReceiptId === rc._id ? (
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
                )}
              </div>
            </div>

            {/* Modal Footer with Actions */}
            <div className="p-3 border-t border-slate-800 flex justify-between items-center bg-slate-950/40">
              <button
                type="button"
                onClick={() => handleDownloadDeliveryPdf(activeDelivery)}
                disabled={downloadingDeliveryId === activeDelivery._id}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-cyan-500/20 text-slate-200 hover:text-cyan-300 border border-slate-700 rounded-lg text-xs font-semibold transition-all"
              >
                {downloadingDeliveryId === activeDelivery._id ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-cyan-400" />
                )}
                <span>Download Challan PDF</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const delToEdit = activeDelivery;
                    setDetailModalOpen(false);
                    handleOpenEdit(delToEdit);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold transition-all shadow-md shadow-cyan-600/20"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit Delivery</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModalOpen && deliveryToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-md w-full p-5 shadow-2xl relative">
            <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span>Delete Delivery Record</span>
            </h3>
            <p className="text-xs text-slate-300 mb-3">
              Are you sure you want to delete delivery{' '}
              <strong className="text-cyan-400">{deliveryToDelete.deliveryNumber}</strong>?
              Associated initial empty roll allocations will be removed.
            </p>

            <div className="mb-4">
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Reason for Deletion <span className="text-rose-400">*</span>
              </label>
              <textarea
                required
                rows={2}
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="Reason (e.g., entered by mistake, wrong party)..."
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-xs text-white focus:ring-1 focus:ring-rose-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white shadow-md shadow-rose-600/20"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
