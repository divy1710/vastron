import React, { useState, useEffect } from 'react';
import {
  Inbox,
  Plus,
  Search,
  Trash2,
  RefreshCw,
  X,
  AlertTriangle,
  PlusCircle,
  MinusCircle,
  Download,
  FileText,
  Eye,
  Edit2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { TfoService } from '../services/tfo.service';
import { exportSingleReceiptPDF } from '../utils/tfo-export';
import type {
  TFOReceipt,
  TFOParty,
  TFODelivery,
  TFOReceiptItem,
} from '../types/tfo.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';

type ReceiptFormItem = {
  yarnQuality: string;
  denier: number | '';
  requiredTpm: number | '';
  actualTpm: number | '';
  finishedRolls: number | '';
  weightKg: number | '';
};

export const TfoReceiptPage: React.FC = () => {
  const { user } = useAuth();
  const [receipts, setReceipts] = useState<TFOReceipt[]>([]);
  const [parties, setParties] = useState<TFOParty[]>([]);
  const [openDeliveries, setOpenDeliveries] = useState<TFODelivery[]>([]);
  const [selectedPartyId, setSelectedPartyId] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<ViewMode>('table');

  // PDF & View details modal
  const [selectedReceiptForView, setSelectedReceiptForView] = useState<TFOReceipt | null>(null);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  // Receipt Modal state (Create & Edit)
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [editingReceipt, setEditingReceipt] = useState<TFOReceipt | null>(null);
  const [editReason, setEditReason] = useState<string>('');

  // Form Fields
  const [modalPartyId, setModalPartyId] = useState<string>('');
  const [modalDeliveryId, setModalDeliveryId] = useState<string>('');
  const [selectedDelivery, setSelectedDelivery] = useState<TFODelivery | null>(null);
  const [receiptDate, setReceiptDate] = useState<string>(
    new Date().toISOString().split('T')[0],
  );
  const [items, setItems] = useState<ReceiptFormItem[]>([
    {
      yarnQuality: 'Nylon',
      denier: 150,
      requiredTpm: 2500,
      actualTpm: 2500,
      finishedRolls: 500,
      weightKg: 250,
    },
  ]);
  const [emptyRollsReturned, setEmptyRollsReturned] = useState<number | ''>(0);
  const [remarks, setRemarks] = useState<string>('');
  const [overrideOverDelivery, setOverrideOverDelivery] = useState<boolean>(false);
  const [showOverrideWarning, setShowOverrideWarning] = useState<boolean>(false);
  const [warningDetails, setWarningDetails] = useState<any | null>(null);

  // Shortage entered by user & Delivery adjustment in other delivery
  const [userShortagePct, setUserShortagePct] = useState<number | ''>(0);
  const [adjustInOtherDelivery, setAdjustInOtherDelivery] = useState<boolean>(false);
  const [secondaryDeliveryId, setSecondaryDeliveryId] = useState<string>('');
  const [secondaryDelivery, setSecondaryDelivery] = useState<TFODelivery | null>(null);
  const [splitPrimaryWeightKg, setSplitPrimaryWeightKg] = useState<number | ''>('');
  const [splitSecondaryWeightKg, setSplitSecondaryWeightKg] = useState<number | ''>('');

  // Delete modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState<boolean>(false);
  const [receiptToDelete, setReceiptToDelete] = useState<TFOReceipt | null>(null);
  const [deleteReason, setDeleteReason] = useState<string>('');

  const fetchReceipts = async () => {
    try {
      setLoading(true);
      const [recData, partyData] = await Promise.all([
        TfoService.getReceipts({
          partyId: selectedPartyId || undefined,
          search: search || undefined,
        }),
        TfoService.getParties({ activeOnly: true }),
      ]);
      setReceipts(recData.items);
      setParties(partyData);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to fetch receipts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReceipts();
  }, [selectedPartyId, search]);

  // When party changes in New Receipt modal (not editing), fetch deliveries for that party
  useEffect(() => {
    if (modalPartyId && !editingReceipt) {
      TfoService.getDeliveries({ partyId: modalPartyId, status: 'ALL' })
        .then((res) => {
          // Sort with open/partially received deliveries first
          const openDels = res.items.filter((d) => d.status !== 'CLOSED');
          setOpenDeliveries(openDels.length > 0 ? openDels : res.items);
          if (openDels.length > 0) {
            setModalDeliveryId(openDels[0]._id);
            setSelectedDelivery(openDels[0]);
            setUserShortagePct(openDels[0].shortagePercentage !== undefined && openDels[0].shortagePercentage !== null ? openDels[0].shortagePercentage : 0);
            prefillItemsFromDelivery(openDels[0]);
          } else if (res.items.length > 0) {
            setModalDeliveryId(res.items[0]._id);
            setSelectedDelivery(res.items[0]);
            setUserShortagePct(res.items[0].shortagePercentage !== undefined && res.items[0].shortagePercentage !== null ? res.items[0].shortagePercentage : 0);
            prefillItemsFromDelivery(res.items[0]);
          } else {
            setModalDeliveryId('');
            setSelectedDelivery(null);
            setUserShortagePct(0);
          }
        })
        .catch(() => setOpenDeliveries([]));
    }
  }, [modalPartyId, editingReceipt]);

  const prefillItemsFromDelivery = (del: TFODelivery) => {
    if (del.items && del.items.length > 0) {
      const defaultItem = del.items[0];
      const pendingKg = Math.max(0, del.totalWeightKg - (del.receivedWeightKg || 0));
      const rolls = Math.max(10, Math.floor(pendingKg * 2));
      const weight = pendingKg > 0 ? Math.min(500, pendingKg) : 100;
      setItems([
        {
          yarnQuality: defaultItem.yarnQuality,
          denier: defaultItem.denier,
          requiredTpm: defaultItem.requiredTpm,
          actualTpm: defaultItem.requiredTpm,
          finishedRolls: rolls,
          weightKg: weight,
        },
      ]);
    }
  };

  const handleDeliverySelect = (deliveryId: string) => {
    setModalDeliveryId(deliveryId);
    const del = openDeliveries.find((d) => d._id === deliveryId);
    if (del) {
      setSelectedDelivery(del);
      setUserShortagePct(del.shortagePercentage !== undefined && del.shortagePercentage !== null ? del.shortagePercentage : 0);
      prefillItemsFromDelivery(del);
    }
  };

  const handleAddItem = () => {
    const defaultQuality = selectedDelivery?.items[0]?.yarnQuality || 'Nylon';
    const defaultDenier = selectedDelivery?.items[0]?.denier || 150;
    const defaultTpm = selectedDelivery?.items[0]?.requiredTpm || 2500;
    setItems([
      ...items,
      {
        yarnQuality: defaultQuality,
        denier: defaultDenier,
        requiredTpm: defaultTpm,
        actualTpm: defaultTpm,
        finishedRolls: 500,
        weightKg: 250,
      },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) {
      toast.error('Receipt must contain at least one item');
      return;
    }
    setItems(items.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: keyof ReceiptFormItem, value: any) => {
    const updated = [...items];
    (updated[index] as any)[field] = value;
    setItems(updated);
  };

  const totalReceivedKg = Math.round(
    items.reduce((sum, item) => sum + (Number(item.weightKg) || 0), 0) * 1000,
  ) / 1000;

  const totalFinishedRolls = items.reduce(
    (sum, item) => sum + (Number(item.finishedRolls) || 0),
    0,
  );

  const deliveredKg = selectedDelivery ? selectedDelivery.totalWeightKg : 0;
  const alreadyReceivedKg = selectedDelivery
    ? editingReceipt
      ? Math.max(
          0,
          Math.round(
            ((selectedDelivery.receivedWeightKg || 0) - editingReceipt.totalWeightKg) * 1000,
          ) / 1000,
        )
      : selectedDelivery.receivedWeightKg || 0
    : 0;

  const currentShortagePct =
    typeof userShortagePct === 'number'
      ? userShortagePct
      : selectedDelivery?.shortagePercentage ?? 0;

  const allowableShortageKg =
    Math.round(deliveredKg * (currentShortagePct / 100) * 1000) / 1000;
  const expectedWeightKg =
    Math.round((deliveredKg - allowableShortageKg) * 1000) / 1000;

  const pendingWithoutShortageKg =
    Math.max(0, Math.round((deliveredKg - alreadyReceivedKg) * 1000) / 1000);

  const pendingWithShortageKg =
    Math.max(0, Math.round((expectedWeightKg - alreadyReceivedKg) * 1000) / 1000);

  const effectivePendingKg =
    currentShortagePct > 0 ? pendingWithShortageKg : pendingWithoutShortageKg;

  const isExceedingPending = totalReceivedKg > effectivePendingKg + 0.001;
  const excessKg = isExceedingPending
    ? Math.round((totalReceivedKg - effectivePendingKg) * 1000) / 1000
    : 0;

  const handleOpenCreate = () => {
    setEditingReceipt(null);
    setEditReason('');
    setAdjustInOtherDelivery(false);
    setSecondaryDeliveryId('');
    setSecondaryDelivery(null);
    setSplitPrimaryWeightKg('');
    setSplitSecondaryWeightKg('');
    const firstParty = parties.length > 0 ? parties[0]._id : '';
    setModalPartyId(firstParty);
    setReceiptDate(new Date().toISOString().split('T')[0]);
    setEmptyRollsReturned(0);
    setRemarks('');
    setOverrideOverDelivery(false);
    setShowOverrideWarning(false);
    setIsModalOpen(true);
  };

  const handleOpenEdit = async (receipt: TFOReceipt) => {
    setEditingReceipt(receipt);
    setEditReason('');
    setAdjustInOtherDelivery(false);
    setSecondaryDeliveryId('');
    setSecondaryDelivery(null);
    setSplitPrimaryWeightKg('');
    setSplitSecondaryWeightKg('');
    const partyId =
      typeof receipt.partyId === 'object' && receipt.partyId !== null
        ? receipt.partyId._id
        : (receipt.partyId as string);
    const deliveryId =
      typeof receipt.deliveryId === 'object' && receipt.deliveryId !== null
        ? receipt.deliveryId._id
        : (receipt.deliveryId as string);

    setModalPartyId(partyId);
    setModalDeliveryId(deliveryId);
    setReceiptDate(new Date(receipt.receiptDate).toISOString().split('T')[0]);
    setItems(
      receipt.items.map((it) => ({
        yarnQuality: it.yarnQuality,
        denier: it.denier,
        requiredTpm: it.requiredTpm,
        actualTpm: it.actualTpm !== undefined && it.actualTpm !== null ? it.actualTpm : '',
        finishedRolls: it.finishedRolls,
        weightKg: it.weightKg,
      })),
    );
    setEmptyRollsReturned(receipt.emptyRollsReturned ?? 0);
    setRemarks(receipt.remarks || '');
    setOverrideOverDelivery(receipt.overrideOverDelivery || false);
    setShowOverrideWarning(false);

    try {
      const del = await TfoService.getDeliveryById(deliveryId);
      setSelectedDelivery(del);
      setUserShortagePct(del.shortagePercentage !== undefined && del.shortagePercentage !== null ? del.shortagePercentage : 0);
    } catch {
      // Keep existing selectedDelivery if any
    }

    setIsModalOpen(true);
  };

  const handleDownloadPdf = async (receipt: TFOReceipt) => {
    try {
      setDownloadingPdfId(receipt._id);
      // Fetch full populated receipt from backend for highest print fidelity
      const fullReceipt = await TfoService.getReceiptById(receipt._id);
      exportSingleReceiptPDF(fullReceipt, user?.factoryName || 'Textile Management Unit');
      toast.success(`Receipt ${receipt.receiptNumber} PDF downloaded`);
    } catch (err: any) {
      // Fallback with current receipt object
      exportSingleReceiptPDF(receipt, user?.factoryName || 'Textile Management Unit');
      toast.success(`Receipt ${receipt.receiptNumber} PDF downloaded`);
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const handleSubmitReceipt = async (e?: React.FormEvent, forceOverride = false) => {
    if (e) e.preventDefault();

    if (!modalPartyId || !modalDeliveryId) {
      toast.error('Please select both a TFO Party and a Delivery reference');
      return;
    }
    if (totalReceivedKg <= 0) {
      toast.error('Total received weight must be positive');
      return;
    }

    if (adjustInOtherDelivery) {
      if (!secondaryDeliveryId) {
        toast.error('Please select the secondary reference delivery to adjust excess');
        return;
      }
      if (secondaryDeliveryId === modalDeliveryId) {
        toast.error('Secondary delivery must be different from primary delivery');
        return;
      }
    }

    const sanitizedItems: TFOReceiptItem[] = items.map((it) => ({
      yarnQuality: it.yarnQuality || 'Yarn',
      denier: Number(it.denier) || 0,
      requiredTpm: Number(it.requiredTpm) || 0,
      actualTpm:
        it.actualTpm === '' || it.actualTpm === undefined || it.actualTpm === null
          ? Number(it.requiredTpm) || 0
          : Number(it.actualTpm),
      finishedRolls: Number(it.finishedRolls) || 0,
      weightKg: Number(it.weightKg) || 0,
    }));

    try {
      setSubmitting(true);
      if (adjustInOtherDelivery && secondaryDeliveryId) {
        const pWeight =
          typeof splitPrimaryWeightKg === 'number' && splitPrimaryWeightKg > 0
            ? splitPrimaryWeightKg
            : effectivePendingKg;
        const sWeight =
          typeof splitSecondaryWeightKg === 'number' && splitSecondaryWeightKg > 0
            ? splitSecondaryWeightKg
            : Math.round((totalReceivedKg - pWeight) * 1000) / 1000;

        await TfoService.createReceipt({
          partyId: modalPartyId,
          deliveryId: modalDeliveryId,
          receiptDate,
          items: sanitizedItems,
          emptyRollsReturned: Number(emptyRollsReturned) || 0,
          remarks,
          shortagePercentage: typeof userShortagePct === 'number' ? userShortagePct : undefined,
          adjustment: {
            secondaryDeliveryId,
            primaryWeightKg: pWeight,
            secondaryWeightKg: sWeight,
          },
        });

        toast.success(
          `Material receipt recorded: ${pWeight} KG to ${selectedDelivery?.deliveryNumber} (Closed) & ${sWeight} KG adjusted to ${secondaryDelivery?.deliveryNumber || 'other delivery'}`,
        );
      } else if (editingReceipt) {
        await TfoService.updateReceipt(editingReceipt._id, {
          receiptDate,
          items: sanitizedItems,
          emptyRollsReturned: Number(emptyRollsReturned) || 0,
          remarks,
          reason: editReason || 'Receipt details updated',
          overrideOverDelivery: forceOverride || overrideOverDelivery,
        });
        toast.success(`Receipt ${editingReceipt.receiptNumber} updated successfully`);
      } else {
        await TfoService.createReceipt({
          partyId: modalPartyId,
          deliveryId: modalDeliveryId,
          receiptDate,
          items: sanitizedItems,
          emptyRollsReturned: Number(emptyRollsReturned) || 0,
          remarks,
          shortagePercentage: typeof userShortagePct === 'number' ? userShortagePct : undefined,
          overrideOverDelivery: forceOverride || overrideOverDelivery,
          idempotencyKey: `rec_${modalDeliveryId}_${receiptDate}_${totalReceivedKg}_${totalFinishedRolls}`,
        });
        toast.success('Material receipt recorded successfully');
      }

      setIsModalOpen(false);
      setShowOverrideWarning(false);
      setEditingReceipt(null);
      setAdjustInOtherDelivery(false);
      fetchReceipts();
    } catch (err: any) {
      if (err.response?.data?.code === 'OVER_DELIVERY_WARNING') {
        setWarningDetails(err.response.data.details);
        setShowOverrideWarning(true);
      } else {
        toast.error(err.response?.data?.message || 'Failed to save receipt');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePrompt = (receipt: TFOReceipt) => {
    setReceiptToDelete(receipt);
    setDeleteReason('');
    setDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!receiptToDelete) return;
    if (!deleteReason.trim() || deleteReason.trim().length < 3) {
      toast.error('Please provide a reason for reversal (min 3 chars)');
      return;
    }

    try {
      await TfoService.deleteReceipt(receiptToDelete._id, deleteReason);
      toast.success('Receipt deleted and delivery balances safely reverted');
      setDeleteModalOpen(false);
      fetchReceipts();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to revert receipt');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 p-4 rounded-xl border border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Inbox className="w-5 h-5 text-emerald-400" />
            <span>Finished Material Receipt</span>
          </h2>
          <p className="text-xs text-slate-400">
            Record processed yarn rolls returned by TFO workers against original delivery challans
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
            <div className="relative w-full sm:w-auto">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search receipt no..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg pl-8 pr-3 py-2 w-full sm:w-48 focus:ring-1 focus:ring-cyan-500 focus:outline-none"
              />
            </div>

            <select
              value={selectedPartyId}
              onChange={(e) => setSelectedPartyId(e.target.value)}
              className="w-full sm:w-auto bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:ring-1 focus:ring-cyan-500 focus:outline-none"
            >
              <option value="">All TFO Parties</option>
              {parties.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <ViewModeToggle mode={viewMode} onChange={setViewMode} className="w-full sm:w-auto justify-center shrink-0" />

          <button
            onClick={handleOpenCreate}
            className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-3 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-emerald-600/20 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Record Receipt</span>
          </button>
        </div>
      </div>

      {/* Receipts Table / Card View */}
      {viewMode === 'card' ? (
        loading ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500 text-xs">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
            Loading material receipts...
          </div>
        ) : receipts.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500 text-xs">
            No material receipts recorded yet. Click "Record Receipt" to add one.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {receipts.map((r) => (
              <div
                key={r._id}
                className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 shadow-sm hover:border-slate-700 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold text-sm text-emerald-400">{r.receiptNumber}</div>
                    <div className="text-xs font-medium text-white mt-0.5">
                      {r.partyId?.name || 'Party'} · <span className="text-slate-400">{formatDateDDMMYY(r.receiptDate)}</span>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-cyan-400">{r.deliveryId?.deliveryNumber || '—'}</span>
                </div>

                <div className="text-[11px] text-slate-400 truncate">
                  {r.items.map((i) => `${i.yarnQuality} ${i.denier}D @ ${i.actualTpm || i.requiredTpm} TPM`).join(', ')}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-xs font-mono">
                  <div>
                    <span className="block text-[10px] font-sans uppercase text-slate-500">Received</span>
                    <span className="font-bold text-emerald-400">{r.totalWeightKg.toLocaleString('en-IN')} KG</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-sans uppercase text-slate-500">Finished Rolls</span>
                    <span className="font-bold text-slate-200">{r.finishedRolls.toLocaleString('en-IN')}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-sans uppercase text-slate-500">Empty Ret.</span>
                    <span className="font-bold text-amber-400">{r.emptyRollsReturned.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 flex items-center justify-end gap-1.5">
                  <button
                    onClick={() => handleDownloadPdf(r)}
                    disabled={downloadingPdfId === r._id}
                    className="p-1.5 bg-slate-800 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-400 rounded transition-colors"
                    title="Download Receipt PDF"
                  >
                    {downloadingPdfId === r._id ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    onClick={() => handleOpenEdit(r)}
                    className="p-1.5 bg-slate-800 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-400 rounded transition-colors"
                    title="Edit Material Receipt"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setSelectedReceiptForView(r)}
                    className="p-1.5 bg-slate-800 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-400 rounded transition-colors"
                    title="View Receipt Details"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDeletePrompt(r)}
                    className="p-1.5 bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded transition-colors"
                    title="Revert Receipt"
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
                <th className="px-4 py-3">Receipt No</th>
                <th className="px-4 py-3">Receipt Date</th>
                <th className="px-4 py-3">TFO Party</th>
                <th className="px-4 py-3">Delivery Ref</th>
                <th className="px-4 py-3">Quality & TPM</th>
                <th className="px-4 py-3 text-right">Received KG</th>
                <th className="px-4 py-3 text-right">Finished Rolls</th>
                <th className="px-4 py-3 text-right">Empty Rolls Ret</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={9} className="text-center py-8 text-slate-500">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
                    Loading material receipts...
                  </td>
                </tr>
              ) : receipts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-8 text-slate-500">
                    No material receipts recorded yet. Click "Record Receipt" to add one.
                  </td>
                </tr>
              ) : (
                receipts.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-emerald-400">
                      <div>{r.receiptNumber}</div>
                      {r.overrideOverDelivery && (
                        <span className="text-[9px] bg-amber-500/20 text-amber-300 px-1 py-0.2 rounded font-sans">
                          Over-Delivery Override
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      {formatDateDDMMYY(r.receiptDate)}
                    </td>
                    <td className="px-4 py-3 font-medium text-white">
                      {r.partyId?.name || 'Party'}
                    </td>
                    <td className="px-4 py-3 font-mono text-cyan-400">
                      {r.deliveryId?.deliveryNumber || '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-300 max-w-xs truncate">
                      {r.items
                        .map(
                          (i) =>
                            `${i.yarnQuality} ${i.denier}D @ ${i.actualTpm || i.requiredTpm} TPM`,
                        )
                        .join(', ')}
                    </td>
                    <td className="px-4 py-3 text-right text-emerald-400 font-bold font-mono">
                      {r.totalWeightKg.toLocaleString('en-IN')} KG
                    </td>
                    <td className="px-4 py-3 text-right text-slate-200 font-mono font-medium">
                      {r.finishedRolls.toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-right text-amber-400 font-mono">
                      {r.emptyRollsReturned.toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleDownloadPdf(r)}
                          disabled={downloadingPdfId === r._id}
                          className="p-1.5 bg-slate-800 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-400 rounded transition-colors"
                          title="Download Receipt PDF"
                        >
                          {downloadingPdfId === r._id ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          onClick={() => handleOpenEdit(r)}
                          className="p-1.5 bg-slate-800 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-400 rounded transition-colors"
                          title="Edit Material Receipt"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setSelectedReceiptForView(r)}
                          className="p-1.5 bg-slate-800 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-400 rounded transition-colors"
                          title="View Receipt Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeletePrompt(r)}
                          className="p-1.5 bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded transition-colors"
                          title="Revert Receipt"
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

      {/* Record / Edit Receipt Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl relative overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                {editingReceipt ? (
                  <>
                    <Edit2 className="w-4 h-4 text-cyan-400" />
                    <span>Edit Finished Material Receipt: {editingReceipt.receiptNumber}</span>
                  </>
                ) : (
                  <>
                    <Inbox className="w-4 h-4 text-emerald-400" />
                    <span>Record Finished Material Receipt</span>
                  </>
                )}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitReceipt} className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Party, Delivery & Shortage Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    TFO Party <span className="text-rose-400">*</span>
                    {editingReceipt && <span className="text-slate-500 font-normal ml-1">(Locked)</span>}
                  </label>
                  <select
                    required
                    disabled={!!editingReceipt}
                    value={modalPartyId}
                    onChange={(e) => setModalPartyId(e.target.value)}
                    className={`w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-emerald-500 focus:outline-none ${
                      editingReceipt ? 'opacity-70 cursor-not-allowed' : ''
                    }`}
                  >
                    <option value="">Select TFO Party</option>
                    {parties.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Reference Delivery <span className="text-rose-400">*</span>
                    {editingReceipt && <span className="text-slate-500 font-normal ml-1">(Locked)</span>}
                  </label>
                  <select
                    required
                    disabled={!!editingReceipt}
                    value={modalDeliveryId}
                    onChange={(e) => handleDeliverySelect(e.target.value)}
                    className={`w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-emerald-500 focus:outline-none ${
                      editingReceipt ? 'opacity-70 cursor-not-allowed' : ''
                    }`}
                  >
                    <option value="">Select Delivery Reference</option>
                    {openDeliveries.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.deliveryNumber} (Pending:{' '}
                        {Math.max(0, d.totalWeightKg - (d.receivedWeightKg || 0))} KG)
                      </option>
                    ))}
                    {selectedDelivery && !openDeliveries.some((d) => d._id === selectedDelivery._id) && (
                      <option value={selectedDelivery._id}>
                        {selectedDelivery.deliveryNumber} (Selected)
                      </option>
                    )}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
                    <span>Shortage %</span>
                    {allowableShortageKg > 0 && (
                      <span className="text-[10px] text-amber-400 font-mono">
                        {allowableShortageKg} KG
                      </span>
                    )}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={userShortagePct !== undefined && userShortagePct !== null ? userShortagePct : ''}
                      onChange={(e) =>
                        setUserShortagePct(
                          e.target.value === '' ? '' : Math.max(0, parseFloat(e.target.value) || 0),
                        )
                      }
                      placeholder="0"
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-3 pr-7 py-2 text-xs text-amber-400 font-mono font-bold focus:ring-1 focus:ring-amber-500 focus:outline-none"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                      %
                    </span>
                  </div>
                </div>
              </div>

              {/* Delivery Reference Status Card */}
              {selectedDelivery && (
                <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 text-[10px] block">Delivered Yarn</span>
                    <span className="font-bold text-white font-mono">
                      {deliveredKg} KG
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 text-[10px] block">
                      {editingReceipt ? 'Other Receipts Received' : 'Already Received'}
                    </span>
                    <span className="font-bold text-emerald-400 font-mono">
                      {alreadyReceivedKg} KG
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 text-[10px] block">
                      Shortage ({currentShortagePct}%)
                    </span>
                    <span className="font-bold text-amber-400 font-mono">
                      {allowableShortageKg} KG
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 text-[10px] block">
                      Pending to Fulfill
                    </span>
                    <span className="font-bold text-cyan-400 font-mono">
                      {pendingWithShortageKg} KG
                    </span>
                    {currentShortagePct > 0 && (
                      <span className="text-[10px] text-slate-500 block">
                        ({pendingWithoutShortageKg} KG w/o shortage)
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Receipt Date <span className="text-rose-400">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={receiptDate}
                  onChange={(e) => setReceiptDate(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              {/* Items Section */}
              <div className="border border-slate-800 rounded-lg p-3 bg-slate-950/40 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                    Finished Material Items
                  </span>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold"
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
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] text-slate-400 mb-0.5">Quality</label>
                      <input
                        type="text"
                        required
                        value={item.yarnQuality}
                        onChange={(e) => handleItemChange(index, 'yarnQuality', e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] text-slate-400 mb-0.5">Denier</label>
                      <input
                        type="number"
                        required
                        min="1"
                        value={item.denier !== undefined && item.denier !== null ? item.denier : ''}
                        onChange={(e) =>
                          handleItemChange(
                            index,
                            'denier',
                            e.target.value === '' ? '' : Number(e.target.value),
                          )
                        }
                        className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-xs text-white font-mono"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] text-slate-400 mb-0.5">Act. TPM</label>
                      <input
                        type="number"
                        min="0"
                        value={item.actualTpm !== undefined && item.actualTpm !== null ? item.actualTpm : ''}
                        onChange={(e) =>
                          handleItemChange(
                            index,
                            'actualTpm',
                            e.target.value === '' ? '' : Number(e.target.value),
                          )
                        }
                        placeholder={String(item.requiredTpm || 2500)}
                        className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-xs text-white font-mono"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] text-slate-400 mb-0.5">Rolls</label>
                      <input
                        type="number"
                        required
                        min="0"
                        value={item.finishedRolls !== undefined && item.finishedRolls !== null ? item.finishedRolls : ''}
                        onChange={(e) =>
                          handleItemChange(
                            index,
                            'finishedRolls',
                            e.target.value === '' ? '' : Number(e.target.value),
                          )
                        }
                        className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-xs text-white font-mono"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] text-slate-400 mb-0.5">Weight (KG)</label>
                      <input
                        type="number"
                        step="0.001"
                        required
                        min="0.01"
                        value={item.weightKg !== undefined && item.weightKg !== null ? item.weightKg : ''}
                        onChange={(e) =>
                          handleItemChange(
                            index,
                            'weightKg',
                            e.target.value === '' ? '' : e.target.value,
                          )
                        }
                        className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-xs text-emerald-400 font-bold font-mono"
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-center pt-3 sm:pt-0">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(index)}
                        className="text-slate-500 hover:text-rose-400 transition-colors"
                        title="Remove"
                      >
                        <MinusCircle className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}

                <div className="flex justify-between items-center pt-2 px-1 text-xs">
                  <span className="text-slate-400">Total Receipt Weight:</span>
                  <span className="font-bold text-emerald-400 text-sm font-mono">
                    {totalReceivedKg.toLocaleString('en-IN')} KG ({totalFinishedRolls} Rolls)
                  </span>
                </div>
              </div>

              {/* Excess Adjustment in Another Delivery Banner & Controls */}
              {isExceedingPending && !editingReceipt && (
                <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-xl space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>
                          Received Material ({totalReceivedKg} KG) exceeds pending balance ({effectivePendingKg} KG) by {excessKg} KG
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Fulfill {selectedDelivery?.deliveryNumber} with {effectivePendingKg} KG (closes lot) and adjust remaining {excessKg} KG into another delivery.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const nextState = !adjustInOtherDelivery;
                        setAdjustInOtherDelivery(nextState);
                        if (nextState) {
                          setSplitPrimaryWeightKg(effectivePendingKg);
                          setSplitSecondaryWeightKg(excessKg);
                          const otherOpen = openDeliveries.filter(
                            (d) => d._id !== modalDeliveryId && d.status !== 'CLOSED',
                          );
                          if (otherOpen.length > 0 && !secondaryDeliveryId) {
                            setSecondaryDeliveryId(otherOpen[0]._id);
                            setSecondaryDelivery(otherOpen[0]);
                          }
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm whitespace-nowrap cursor-pointer ${
                        adjustInOtherDelivery
                          ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-600/20'
                          : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40'
                      }`}
                    >
                      {adjustInOtherDelivery ? '✓ Adjusting in Other Delivery' : '+ Adjust in Other Delivery'}
                    </button>
                  </div>

                  {adjustInOtherDelivery && (
                    <div className="pt-2.5 border-t border-amber-500/20 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                            Adjust Excess Into Reference Delivery <span className="text-rose-400">*</span>
                          </label>
                          <select
                            required={adjustInOtherDelivery}
                            value={secondaryDeliveryId}
                            onChange={(e) => {
                              const secId = e.target.value;
                              setSecondaryDeliveryId(secId);
                              const found = openDeliveries.find((d) => d._id === secId);
                              setSecondaryDelivery(found || null);
                            }}
                            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-amber-500 focus:outline-none"
                          >
                            <option value="">Select Other Reference Delivery</option>
                            {openDeliveries
                              .filter((d) => d._id !== modalDeliveryId)
                              .map((d) => (
                                <option key={d._id} value={d._id}>
                                  {d.deliveryNumber} (Pending: {Math.max(0, d.totalWeightKg - (d.receivedWeightKg || 0))} KG)
                                </option>
                              ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-0.5">
                              To {selectedDelivery?.deliveryNumber} (Closes lot)
                            </label>
                            <input
                              type="number"
                              step="0.001"
                              value={splitPrimaryWeightKg}
                              onChange={(e) => {
                                const val = e.target.value === '' ? '' : parseFloat(e.target.value) || 0;
                                setSplitPrimaryWeightKg(val);
                                if (typeof val === 'number') {
                                  setSplitSecondaryWeightKg(
                                    Math.round(Math.max(0, totalReceivedKg - val) * 1000) / 1000,
                                  );
                                }
                              }}
                              className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-emerald-400 font-bold font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-0.5">
                              To Other Delivery (Excess)
                            </label>
                            <input
                              type="number"
                              step="0.001"
                              value={splitSecondaryWeightKg}
                              onChange={(e) => {
                                const val = e.target.value === '' ? '' : parseFloat(e.target.value) || 0;
                                setSplitSecondaryWeightKg(val);
                                if (typeof val === 'number') {
                                  setSplitPrimaryWeightKg(
                                    Math.round(Math.max(0, totalReceivedKg - val) * 1000) / 1000,
                                  );
                                }
                              }}
                              className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-amber-400 font-bold font-mono"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800 text-[11px] flex flex-wrap items-center justify-between gap-2">
                        <span className="text-slate-400">Adjustment Summary:</span>
                        <div className="space-x-2 font-mono">
                          <span className="text-emerald-400 font-semibold">
                            {selectedDelivery?.deliveryNumber}: {splitPrimaryWeightKg || 0} KG
                          </span>
                          <span className="text-slate-500">+</span>
                          <span className="text-amber-400 font-semibold">
                            {secondaryDelivery?.deliveryNumber || 'Other Delivery'}: {splitSecondaryWeightKg || 0} KG
                          </span>
                          <span className="text-slate-500">=</span>
                          <span className="text-white font-bold">{totalReceivedKg} KG</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Empty Rolls Returned & Remarks */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Empty Rolls Returned <span className="text-slate-500 font-normal text-[11px]">(optional)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={emptyRollsReturned !== undefined && emptyRollsReturned !== null ? emptyRollsReturned : ''}
                    onChange={(e) =>
                      setEmptyRollsReturned(
                        e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value, 10) || 0),
                      )
                    }
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-amber-400 font-mono font-bold focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Remarks</label>
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Challan details, vehicle, quality notes..."
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {editingReceipt && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Reason for Modification <span className="text-slate-500 font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    placeholder="e.g. Corrected weight as per revised weight slip..."
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-cyan-500 focus:outline-none"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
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
                  className={`px-4 py-2 rounded-lg text-xs font-semibold text-white shadow-md transition-all ${
                    editingReceipt
                      ? 'bg-cyan-600 hover:bg-cyan-500 shadow-cyan-600/20'
                      : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/20'
                  }`}
                >
                  {submitting
                    ? editingReceipt
                      ? 'Updating...'
                      : 'Saving...'
                    : editingReceipt
                    ? 'Update Material Receipt'
                    : 'Save Material Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Over-Delivery Confirmation Modal */}
      {showOverrideWarning && warningDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-amber-500/50 rounded-xl max-w-lg w-full p-5 shadow-2xl relative space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h3 className="text-base font-bold text-amber-400 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
                <span>Over-Delivery Warning</span>
              </h3>
              <button
                onClick={() => setShowOverrideWarning(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Received weight (
              <strong className="text-emerald-400">
                {warningDetails.requestedReceivedKg} KG
              </strong>
              ) exceeds the remaining pending balance (
              <strong className="text-cyan-400">
                {warningDetails.pendingWithShortageKg ?? warningDetails.pendingWeightKg} KG
              </strong>
              ).
            </p>

            <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 text-xs text-amber-300 grid grid-cols-2 gap-2">
              <div>Delivered: {warningDetails.deliveredWeightKg} KG</div>
              <div>Already Received: {warningDetails.alreadyReceivedWeightKg} KG</div>
              <div>Shortage Allowance: {warningDetails.shortagePercentage ?? 0}%</div>
              <div>
                Pending (with Shortage):{' '}
                <strong className="text-cyan-400">
                  {warningDetails.pendingWithShortageKg ?? warningDetails.pendingWeightKg} KG
                </strong>
              </div>
              <div className="col-span-2 pt-1 border-t border-amber-500/20 font-bold text-amber-200">
                Excess Material: {warningDetails.excessWithShortageKg ?? (warningDetails.requestedReceivedKg - warningDetails.pendingWeightKg)} KG
              </div>
            </div>

            <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800 space-y-3">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <span>Option 1: Adjust Excess in Another Delivery (Recommended)</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Fulfill {selectedDelivery?.deliveryNumber} with {warningDetails.pendingWithShortageKg ?? warningDetails.pendingWeightKg} KG and adjust the excess into another delivery.
              </p>
              <div className="flex gap-2">
                <select
                  value={secondaryDeliveryId}
                  onChange={(e) => {
                    const secId = e.target.value;
                    setSecondaryDeliveryId(secId);
                    const found = openDeliveries.find((d) => d._id === secId);
                    setSecondaryDelivery(found || null);
                  }}
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:ring-1 focus:ring-cyan-500 focus:outline-none"
                >
                  <option value="">Select Other Delivery...</option>
                  {openDeliveries
                    .filter((d) => d._id !== modalDeliveryId)
                    .map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.deliveryNumber} (Pending: {Math.max(0, d.totalWeightKg - (d.receivedWeightKg || 0))} KG)
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!secondaryDeliveryId}
                  onClick={() => {
                    const pW = warningDetails.pendingWithShortageKg ?? warningDetails.pendingWeightKg;
                    const sW = warningDetails.excessWithShortageKg ?? (warningDetails.requestedReceivedKg - warningDetails.pendingWeightKg);
                    setAdjustInOtherDelivery(true);
                    setSplitPrimaryWeightKg(pW);
                    setSplitSecondaryWeightKg(sW);
                    setShowOverrideWarning(false);
                    // submit immediately with adjusted values
                    setTimeout(() => handleSubmitReceipt(), 50);
                  }}
                  className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow transition-all whitespace-nowrap cursor-pointer"
                >
                  Confirm & Adjust
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-between items-center gap-2 pt-2 border-t border-slate-800 text-xs">
              <span className="text-[11px] text-slate-500">Option 2: Authorized Override</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowOverrideWarning(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSubmitReceipt(undefined, true)}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white shadow-md shadow-amber-600/20"
                >
                  Authorize Over-Delivery
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete/Revert Confirmation Modal */}
      {deleteModalOpen && receiptToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-md w-full p-5 shadow-2xl relative">
            <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span>Revert Material Receipt</span>
            </h3>
            <p className="text-xs text-slate-300 mb-3">
              Are you sure you want to revert receipt{' '}
              <strong className="text-emerald-400">{receiptToDelete.receiptNumber}</strong>?
              Delivery pending balance and empty rolls returned will be restored automatically.
            </p>

            <div className="mb-4">
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Reason for Reversal <span className="text-rose-400">*</span>
              </label>
              <textarea
                required
                rows={2}
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="Reason (e.g. entered wrong weight, return rejected)..."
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
                Confirm Reversal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Receipt Details Modal */}
      {selectedReceiptForView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-xl w-full p-5 shadow-2xl relative overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-400" />
                  <span>Finished Inward Slip: {selectedReceiptForView.receiptNumber}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Receipt Date: {formatDateDDMMYY(selectedReceiptForView.receiptDate)}
                </p>
              </div>
              <button
                onClick={() => setSelectedReceiptForView(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
                  <div className="text-[11px] text-slate-400">TFO Party</div>
                  <div className="text-sm font-bold text-white mt-0.5">
                    {selectedReceiptForView.partyId?.name || 'Party'}
                  </div>
                  {selectedReceiptForView.partyId?.phone && (
                    <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                      Phone: {selectedReceiptForView.partyId.phone}
                    </div>
                  )}
                </div>
                <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
                  <div className="text-[11px] text-slate-400">Delivery Reference</div>
                  <div className="text-sm font-bold text-cyan-400 font-mono mt-0.5">
                    {selectedReceiptForView.deliveryId?.deliveryNumber || '—'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Empty Rolls Returned: <strong className="text-amber-400">{selectedReceiptForView.emptyRollsReturned || 0}</strong>
                  </div>
                </div>
              </div>

              {/* Items Breakdown Table */}
              <div>
                <h4 className="text-xs font-bold text-slate-300 uppercase mb-2">Inward Items Breakdown</h4>
                <div className="border border-slate-800 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="px-3 py-2">Quality</th>
                        <th className="px-3 py-2 text-center">Denier</th>
                        <th className="px-3 py-2 text-center">TPM (Req / Act)</th>
                        <th className="px-3 py-2 text-right">Rolls</th>
                        <th className="px-3 py-2 text-right">Weight (KG)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {selectedReceiptForView.items?.map((it, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 text-white font-medium">{it.yarnQuality}</td>
                          <td className="px-3 py-2 text-center text-slate-300 font-mono">{it.denier}D</td>
                          <td className="px-3 py-2 text-center text-slate-300 font-mono">
                            {it.requiredTpm} / <strong className="text-emerald-400">{it.actualTpm || it.requiredTpm}</strong>
                          </td>
                          <td className="px-3 py-2 text-right text-slate-200 font-mono">{it.finishedRolls}</td>
                          <td className="px-3 py-2 text-right text-emerald-400 font-mono font-bold">
                            {it.weightKg} KG
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-950/70 border-t border-slate-800 font-bold">
                      <tr>
                        <td colSpan={3} className="px-3 py-2 text-slate-300">Total</td>
                        <td className="px-3 py-2 text-right font-mono text-white">
                          {selectedReceiptForView.finishedRolls}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-emerald-400 text-sm">
                          {selectedReceiptForView.totalWeightKg} KG
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {selectedReceiptForView.remarks && (
                <div className="p-2.5 bg-slate-950/50 rounded-lg border border-slate-800 text-xs text-slate-300">
                  <span className="text-slate-400 font-medium">Remarks:</span> {selectedReceiptForView.remarks}
                </div>
              )}
            </div>

            <div className="flex justify-between items-center pt-4 border-t border-slate-800 mt-4">
              <button
                type="button"
                onClick={() => setSelectedReceiptForView(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPdf(selectedReceiptForView)}
                disabled={downloadingPdfId === selectedReceiptForView._id}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white shadow-md shadow-emerald-600/20"
              >
                {downloadingPdfId === selectedReceiptForView._id ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Download Receipt PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
