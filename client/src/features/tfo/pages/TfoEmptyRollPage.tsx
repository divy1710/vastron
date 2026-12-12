import React, { useState, useEffect } from 'react';
import {
  Disc,
  Trash2,
  RefreshCw,
  X,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  Sliders,
  Layers,
  Factory,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { TfoService } from '../services/tfo.service';
import type {
  TFOEmptyRollTransaction,
  TFOParty,
  TFORollBalance,
  TFODashboardStats,
} from '../types/tfo.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';

type ActiveModalType = 'NONE' | 'RETURN' | 'ADJUST';

export const TfoEmptyRollPage: React.FC = () => {
  const [transactions, setTransactions] = useState<TFOEmptyRollTransaction[]>([]);
  const [parties, setParties] = useState<TFOParty[]>([]);
  const [dashboardStats, setDashboardStats] = useState<TFODashboardStats | null>(null);
  const [selectedPartyId, setSelectedPartyId] = useState<string>('');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<ViewMode>('table');

  // Active modal
  const [activeModal, setActiveModal] = useState<ActiveModalType>('NONE');
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Modal Form States
  const [modalPartyId, setModalPartyId] = useState<string>('');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [quantity, setQuantity] = useState<number | ''>(100);
  const [rollType, setRollType] = useState<'FILLED' | 'EMPTY'>('EMPTY');
  const [adjustmentReason, setAdjustmentReason] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');

  // Selected party live balance for modal validation & badges
  const [partyRollBalance, setPartyRollBalance] = useState<TFORollBalance | null>(null);
  const [fetchingPartyBalance, setFetchingPartyBalance] = useState<boolean>(false);

  // Delete / Revert modal
  const [deleteModalOpen, setDeleteModalOpen] = useState<boolean>(false);
  const [txnToDelete, setTxnToDelete] = useState<TFOEmptyRollTransaction | null>(null);
  const [deleteReason, setDeleteReason] = useState<string>('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [txnsData, partyData, dashData] = await Promise.all([
        TfoService.getEmptyRolls({
          partyId: selectedPartyId || undefined,
          type: selectedType !== 'ALL' ? selectedType : undefined,
          limit: 200,
        }),
        TfoService.getParties({ activeOnly: true }),
        TfoService.getDashboardStats({ partyId: selectedPartyId || undefined }),
      ]);
      setTransactions(txnsData.items);
      setParties(partyData);
      setDashboardStats(dashData);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load roll data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedPartyId, selectedType]);

  // Fetch party live balance when modal opens or party changes in modal
  useEffect(() => {
    if (!modalPartyId || activeModal === 'NONE') {
      setPartyRollBalance(null);
      return;
    }

    const fetchBalance = async () => {
      try {
        setFetchingPartyBalance(true);
        const bal = await TfoService.getPartyRollBalance(modalPartyId);
        setPartyRollBalance(bal);
      } catch (err) {
        // Fallback or ignore
      } finally {
        setFetchingPartyBalance(false);
      }
    };

    fetchBalance();
  }, [modalPartyId, activeModal]);

  // Modal Open Handlers
  const openReturnModal = (preselectedPartyId?: string) => {
    const defaultParty = preselectedPartyId || selectedPartyId || (parties.length > 0 ? parties[0]._id : '');
    setModalPartyId(defaultParty);
    setDate(new Date().toISOString().split('T')[0]);
    setQuantity(50);
    setRemarks('');
    setActiveModal('RETURN');
  };

  const openAdjustModal = (preselectedPartyId?: string) => {
    const defaultParty = preselectedPartyId || selectedPartyId || (parties.length > 0 ? parties[0]._id : '');
    setModalPartyId(defaultParty);
    setDate(new Date().toISOString().split('T')[0]);
    setQuantity(10);
    setRollType('EMPTY');
    setAdjustmentReason('');
    setRemarks('');
    setActiveModal('ADJUST');
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalPartyId) {
      toast.error('Please select a TFO Party');
      return;
    }
    const qtyNum = Number(quantity) || 0;
    if (qtyNum <= 0) {
      toast.error('Quantity must be greater than 0');
      return;
    }
    const maxPending =
      partyRollBalance?.pendingRolls ?? partyRollBalance?.emptyRollsPendingReturn ?? 0;
    if (partyRollBalance && qtyNum > maxPending) {
      toast.error(
        `Cannot return ${qtyNum} rolls. Only ${maxPending} empty rolls pending return for this TFO party.`,
      );
      return;
    }

    try {
      setSubmitting(true);
      await TfoService.returnEmptyRolls({
        partyId: modalPartyId,
        date,
        quantity: qtyNum,
        remarks: remarks.trim(),
      });
      toast.success(`Recorded return of ${qtyNum} empty rolls to TFO party`);
      setActiveModal('NONE');
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to record roll return');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalPartyId) {
      toast.error('Please select a TFO Party');
      return;
    }
    const qtyNum = Number(quantity) || 0;
    if (qtyNum <= 0) {
      toast.error('Quantity must be greater than 0');
      return;
    }
    if (!adjustmentReason.trim() || adjustmentReason.trim().length < 3) {
      toast.error('Please specify a valid adjustment reason (e.g., damaged in transit, lost)');
      return;
    }

    try {
      setSubmitting(true);
      await TfoService.adjustRolls({
        partyId: modalPartyId,
        date,
        rollType,
        quantity: qtyNum,
        reason: adjustmentReason.trim(),
        remarks: remarks.trim(),
      });
      toast.success(`Adjusted ${qtyNum} ${rollType} rolls`);
      setActiveModal('NONE');
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to record adjustment');
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Prompt
  const handleDeletePrompt = (txn: TFOEmptyRollTransaction) => {
    setTxnToDelete(txn);
    setDeleteReason('');
    setDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!txnToDelete) return;
    if (!deleteReason.trim() || deleteReason.trim().length < 3) {
      toast.error('Please provide a reason (min 3 chars)');
      return;
    }

    try {
      await TfoService.deleteEmptyRoll(txnToDelete._id, deleteReason);
      toast.success('Roll transaction reverted and balance restored');
      setDeleteModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to revert transaction');
    }
  };

  // Filtered transactions for search
  const filteredTransactions = transactions.filter((t) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      t.transactionNumber?.toLowerCase().includes(q) ||
      t.partyId?.name?.toLowerCase().includes(q) ||
      t.machineNumber?.toLowerCase().includes(q) ||
      t.reason?.toLowerCase().includes(q) ||
      t.remarks?.toLowerCase().includes(q)
    );
  });

  // Calculate totals from dashboard stats or transactions
  const totalReceived =
    dashboardStats?.totalRollsReceived ?? dashboardStats?.filledRollsReceived ?? 0;
  const totalReturned =
    dashboardStats?.totalRollsReturned ?? dashboardStats?.emptyRollsReturned ?? 0;
  const totalPending =
    dashboardStats?.pendingRolls ?? dashboardStats?.emptyRollsPendingReturn ?? 0;
  const totalAdjustments = dashboardStats?.totalAdjustments ?? 0;

  return (
    <div className="space-y-6">
      {/* ── Header & Action Controls ──────────────────────────────────────── */}
      <div className="bg-slate-900/90 p-4 sm:p-5 rounded-xl border border-slate-800 shadow-sm space-y-4">
        {/* Row 1: Title & Primary Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-white flex items-center gap-2 tracking-tight">
              <Disc className="w-5 h-5 text-amber-400 shrink-0" />
              <span>Roll Management</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Track rolls received with yarn from twisters and return empty rolls directly per TFO party
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2.5 w-full sm:w-auto shrink-0">
            <button
              onClick={() => openAdjustModal()}
              className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-amber-500/40 text-amber-300 hover:text-white rounded-lg text-xs font-semibold transition-all"
              title="Adjust damaged or lost rolls with reason"
            >
              <Sliders className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Adjust (Damaged)</span>
            </button>

            <button
              onClick={() => openReturnModal()}
              className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-blue-600/20 transition-all"
              title="Dispatch empty rolls back to external TFO owner"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Return to TFO</span>
            </button>
          </div>
        </div>

        {/* Row 2: Filter Toolbar */}
        <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2.5 flex-1 w-full sm:w-auto">
            {/* Party Filter */}
            <select
              value={selectedPartyId}
              onChange={(e) => setSelectedPartyId(e.target.value)}
              className="w-full sm:w-auto bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 sm:min-w-[180px] focus:ring-1 focus:ring-cyan-500 focus:outline-none"
            >
              <option value="">All TFO Parties</option>
              {parties.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>

            {/* Type Filter */}
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-full sm:w-auto bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 sm:min-w-[150px] focus:ring-1 focus:ring-cyan-500 focus:outline-none"
            >
              <option value="ALL">All Actions</option>
              <option value="RETURN">Returned to TFO</option>
              <option value="ADJUSTMENT">Roll Adjustment</option>
            </select>
          </div>

          {(selectedPartyId || selectedType !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSelectedPartyId('');
                setSelectedType('ALL');
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/70 text-xs font-medium transition-colors shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* ── 4 Key Roll Metrics ────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Rolls Received */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Rolls Received from TFO</span>
            <Layers className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2 font-mono">
            {totalReceived.toLocaleString('en-IN')}
          </div>
          <div className="flex items-center gap-1 text-[11px] text-cyan-400 mt-1">
            <span>Inwarded with Finished Yarn</span>
          </div>
          <div className="absolute right-0 bottom-0 translate-x-2 translate-y-2 opacity-5 pointer-events-none">
            <Layers className="w-24 h-24 text-cyan-400" />
          </div>
        </div>

        {/* Metric 2: Empty Rolls Returned */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Empty Rolls Returned</span>
            <CheckCircle2 className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-blue-400 mt-2 font-mono">
            {totalReturned.toLocaleString('en-IN')}
          </div>
          <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-1">
            <span>Dispatched back to external twisters</span>
          </div>
        </div>

        {/* Metric 3: Pending Rolls to Return */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Pending Rolls to Return</span>
            <RotateCcw className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-400 mt-2 font-mono">
            {totalPending.toLocaleString('en-IN')}
          </div>
          <div className="flex items-center gap-1 text-[11px] text-amber-400/80 mt-1">
            <span>Must be returned to TFO Party</span>
          </div>
          <div className="absolute right-0 bottom-0 translate-x-2 translate-y-2 opacity-5 pointer-events-none">
            <RotateCcw className="w-24 h-24 text-amber-400" />
          </div>
        </div>

        {/* Metric 4: Roll Adjustments */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Damaged / Lost Adjustments</span>
            <Sliders className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-rose-400 mt-2 font-mono">
            {totalAdjustments.toLocaleString('en-IN')}
          </div>
          <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-1">
            <span>Accounted damaged or lost rolls</span>
          </div>
        </div>
      </div>

      {/* ── Party-Wise Roll Balances Breakdown Card ───────────────────────── */}
      {dashboardStats?.partyBalances && dashboardStats.partyBalances.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-800 bg-slate-950/40 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <Disc className="w-4 h-4 text-cyan-400" />
                <span>Party-Wise Roll Balances (Isolated per TFO Party)</span>
              </h3>
              <p className="text-xs text-slate-400">
                Track each external worker's inward rolls, returned empties, and net pending rolls
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="px-4 py-3">TFO Party</th>
                  <th className="px-4 py-3 text-right">Rolls Received</th>
                  <th className="px-4 py-3 text-right">Rolls Returned</th>
                  <th className="px-4 py-3 text-right">Adjustments</th>
                  <th className="px-4 py-3 text-right font-bold text-amber-400">Pending Return</th>
                  <th className="px-4 py-3 text-center">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {dashboardStats.partyBalances.map((pb) => {
                  const pReceived = pb.filledRollsReceived ?? pb.finishedRolls ?? 0;
                  const pReturned = pb.emptyRollsReturned ?? pb.rollsReturned ?? 0;
                  const pAdjusted = (pb.emptyAdjustments ?? 0) + (pb.filledAdjustments ?? 0);
                  const pPending = pb.emptyRollsPendingReturn ?? pb.pendingRolls ?? Math.max(0, pReceived - pReturned - pAdjusted);
                  return (
                    <tr key={pb.partyId} className="hover:bg-slate-800/30 transition-colors">
                      <td className="px-4 py-3 font-semibold text-white">
                        <div>{pb.partyName}</div>
                        {pb.phone && <div className="text-[10px] text-slate-500 font-mono">{pb.phone}</div>}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-300">
                        {pReceived.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-blue-400">
                        {pReturned.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-400">
                        {pAdjusted.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-amber-300 bg-amber-950/20">
                        {pPending.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => openReturnModal(pb.partyId)}
                          disabled={pPending <= 0}
                          className="px-2.5 py-1 bg-blue-500/20 hover:bg-blue-500/30 disabled:opacity-40 disabled:cursor-not-allowed text-blue-300 border border-blue-500/30 rounded text-[10px] font-semibold transition-colors"
                          title="Return empty rolls to this party"
                        >
                          Return Rolls
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Transaction History Table ─────────────────────────────────────── */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-800 bg-slate-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-white text-sm flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-cyan-400" />
              <span>Roll Movement & Audit History</span>
            </h3>
            <p className="text-xs text-slate-400">
              Detailed log of loom consumptions, party returns, and damaged roll adjustments
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search txn / party / loom..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg pl-8 pr-3 py-1.5 focus:ring-1 focus:ring-cyan-500 focus:outline-none"
              />
            </div>
            <ViewModeToggle mode={viewMode} onChange={setViewMode} className="shrink-0" />
          </div>
        </div>

        {viewMode === 'card' ? (
          loading ? (
            <div className="text-center py-12 text-slate-500 text-xs">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
              Loading roll transactions...
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-xs">
              No roll movements recorded yet. Use the buttons above to record consumption or returns.
            </div>
          ) : (
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredTransactions.map((t) => (
                <div
                  key={t._id}
                  className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-3 hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono font-bold text-sm text-white">{t.transactionNumber}</div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        {t.partyId?.name || 'Party'} · <span className="text-slate-400">{formatDateDDMMYY(t.date)}</span>
                      </div>
                    </div>
                    <div className="font-mono font-bold text-sm text-white">
                      {t.quantity.toLocaleString('en-IN')} rolls
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    {t.transactionType === 'CONSUMPTION' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        <Factory className="w-3 h-3" />
                        <span>Loom Consumption</span>
                      </span>
                    )}
                    {(t.transactionType === 'RETURN' || t.transactionType === 'RETURNED') && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                        <RotateCcw className="w-3 h-3" />
                        <span>Returned to TFO</span>
                      </span>
                    )}
                    {t.transactionType === 'ADJUSTMENT' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        <Sliders className="w-3 h-3" />
                        <span>Adjustment ({t.subType || 'ROLL'})</span>
                      </span>
                    )}
                    {t.transactionType === 'GIVEN' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold bg-slate-800 text-slate-400 border border-slate-700">
                        <span>Legacy Given</span>
                      </span>
                    )}
                    {t.machineNumber && (
                      <span className="font-mono text-slate-300">Loom: {t.machineNumber}</span>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span className="truncate">
                      {t.reason || t.remarks || (t.deliveryId?.deliveryNumber ? `Ref: ${t.deliveryId.deliveryNumber}` : '—')}
                    </span>
                    <button
                      onClick={() => handleDeletePrompt(t)}
                      className="p-1.5 bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded transition-colors shrink-0"
                      title="Delete / Revert Transaction"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800 uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-4 py-3">Txn Number</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">TFO Party</th>
                <th className="px-4 py-3">Action Type</th>
                <th className="px-4 py-3 text-right">Quantity</th>
                <th className="px-4 py-3">Machine / Loom</th>
                <th className="px-4 py-3">Reference / Reason</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-slate-500">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
                    Loading roll transactions...
                  </td>
                </tr>
              ) : filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-slate-500">
                    No roll movements recorded yet. Use the buttons above to record consumption or returns.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-white">
                      {t.transactionNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      {formatDateDDMMYY(t.date)}
                    </td>
                    <td className="px-4 py-3 font-medium text-white">
                      {t.partyId?.name || 'Party'}
                    </td>
                    <td className="px-4 py-3">
                      {t.transactionType === 'CONSUMPTION' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          <Factory className="w-3 h-3" />
                          <span>Loom Consumption</span>
                        </span>
                      )}
                      {(t.transactionType === 'RETURN' || t.transactionType === 'RETURNED') && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                          <RotateCcw className="w-3 h-3" />
                          <span>Returned to TFO</span>
                        </span>
                      )}
                      {t.transactionType === 'ADJUSTMENT' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          <Sliders className="w-3 h-3" />
                          <span>Adjustment ({t.subType || 'ROLL'})</span>
                        </span>
                      )}
                      {t.transactionType === 'GIVEN' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-400 border border-slate-700">
                          <span>Legacy Given</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-white">
                      {t.quantity.toLocaleString('en-IN')} rolls
                    </td>
                    <td className="px-4 py-3 text-slate-300 font-mono">
                      {t.machineNumber || '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-300 max-w-xs truncate">
                      {t.reason || t.remarks || (t.deliveryId?.deliveryNumber ? `Ref: ${t.deliveryId.deliveryNumber}` : '—')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDeletePrompt(t)}
                        className="p-1.5 bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded transition-colors"
                        title="Delete / Revert Transaction"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {/* ── Modal 1: Return Empty Rolls to TFO ────────────────────────────── */}
      {activeModal === 'RETURN' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-md w-full p-6 shadow-2xl relative">
            <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-blue-400" />
                <span>Return Empty Rolls to TFO Party</span>
              </h3>
              <button
                onClick={() => setActiveModal('NONE')}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReturnSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  TFO Party <span className="text-rose-400">*</span>
                </label>
                <select
                  required
                  value={modalPartyId}
                  onChange={(e) => setModalPartyId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-blue-500 focus:outline-none"
                >
                  <option value="">Select TFO Party</option>
                  {parties.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </select>

                {/* Live Pending Return Badge */}
                {modalPartyId && (
                  <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-amber-400 bg-amber-950/40 p-2 rounded border border-amber-800/40 font-mono">
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>
                      Pending Return:{' '}
                      <strong className="text-white">
                        {fetchingPartyBalance
                          ? '...'
                          : (partyRollBalance?.pendingRolls ?? partyRollBalance?.emptyRollsPendingReturn ?? 0).toLocaleString('en-IN')}
                      </strong>{' '}
                      empty rolls
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Empty Rolls Returned <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max={
                      (partyRollBalance?.pendingRolls ?? partyRollBalance?.emptyRollsPendingReturn) ||
                      undefined
                    }
                    value={quantity !== undefined && quantity !== null ? quantity : ''}
                    onChange={(e) =>
                      setQuantity(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-blue-400 font-mono font-bold focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Return Date <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Challan / Vehicle / Remarks
                </label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. Sent via Tempo GJ-05-1234, Challan #402"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveModal('NONE')}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    (partyRollBalance !== null &&
                      ((partyRollBalance?.pendingRolls ??
                        partyRollBalance?.emptyRollsPendingReturn ??
                        0) <= 0 ||
                        (Number(quantity) || 0) >
                          (partyRollBalance?.pendingRolls ??
                            partyRollBalance?.emptyRollsPendingReturn ??
                            0)))
                  }
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-white shadow-md shadow-blue-600/20"
                >
                  {submitting ? 'Recording...' : 'Record Return'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal 2: Roll Adjustment (Damaged / Lost) ────────────────────── */}
      {activeModal === 'ADJUST' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-md w-full p-6 shadow-2xl relative">
            <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Sliders className="w-4 h-4 text-amber-400" />
                <span>Roll Adjustment (Damaged / Lost)</span>
              </h3>
              <button
                onClick={() => setActiveModal('NONE')}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  TFO Party <span className="text-rose-400">*</span>
                </label>
                <select
                  required
                  value={modalPartyId}
                  onChange={(e) => setModalPartyId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-amber-500 focus:outline-none"
                >
                  <option value="">Select TFO Party</option>
                  {parties.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Roll Subtype <span className="text-rose-400">*</span>
                  </label>
                  <select
                    value={rollType}
                    onChange={(e) => setRollType(e.target.value as 'FILLED' | 'EMPTY')}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-amber-500 focus:outline-none"
                  >
                    <option value="EMPTY">Empty Roll (Damaged / Lost)</option>
                    <option value="FILLED">Filled Roll (Damaged / Defect)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Quantity <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={quantity !== undefined && quantity !== null ? quantity : ''}
                    onChange={(e) =>
                      setQuantity(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-amber-400 font-mono font-bold focus:ring-1 focus:ring-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Adjustment Date <span className="text-rose-400">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Reason for Adjustment <span className="text-rose-400">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  value={adjustmentReason}
                  onChange={(e) => setAdjustmentReason(e.target.value)}
                  placeholder="e.g. 5 rolls broken during loom shedding; 5 lost in transit..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-xs text-white focus:ring-1 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Remarks</label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Additional audit notes..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveModal('NONE')}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-white shadow-md shadow-amber-600/20"
                >
                  {submitting ? 'Recording...' : 'Record Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Delete Confirmation Modal ────────────────────────────────────── */}
      {deleteModalOpen && txnToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-md w-full p-5 shadow-2xl relative">
            <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span>Revert Roll Transaction</span>
            </h3>
            <p className="text-xs text-slate-300 mb-3">
              Are you sure you want to revert transaction{' '}
              <strong className="text-amber-400">{txnToDelete.transactionNumber}</strong>?
              This will update live balances and record an audit log.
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
                placeholder="Reason for reverting this transaction..."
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
    </div>
  );
};
