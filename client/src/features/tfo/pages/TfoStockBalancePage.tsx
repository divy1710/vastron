import React, { useState, useEffect, useMemo } from 'react';
import {
  Scale,
  Search,
  RefreshCw,
  Layers,
  Send,
  Download,
  SlidersHorizontal,
  Check,
  RotateCcw,
  RotateCw,
  X,
  FileSpreadsheet,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { TfoService } from '../services/tfo.service';
import type { TFOStockBalances, TFOParty, TFOTpmReceivedSummary } from '../types/tfo.types';
import {
  exportTfoStockBalancesPDF,
  exportTfoStockBalancesExcel,
  DELIVERY_STOCK_COLUMNS,
  QUALITY_STOCK_COLUMNS,
} from '../utils/tfo-export';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';

export const TfoStockBalancePage: React.FC = () => {
  const { user } = useAuth();
  const [balances, setBalances] = useState<TFOStockBalances | null>(null);
  const [parties, setParties] = useState<TFOParty[]>([]);
  const [selectedPartyId, setSelectedPartyId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'DELIVERY' | 'QUALITY' | 'TPM'>('DELIVERY');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<ViewMode>('table');

  // Column customization state
  const [customModalOpen, setCustomModalOpen] = useState<boolean>(false);

  // Stock adjustment modal state
  const ADJUSTMENT_REASONS = [
    'Sold to Other Party',
    'Raw Yarn Returned Back',
    'Damaged / Wastage',
    'Quality Rejected',
    'Weight / Scale Difference',
    'Other',
  ] as const;

  const [adjustModalOpen, setAdjustModalOpen] = useState<boolean>(false);
  const [adjustDeliveryId, setAdjustDeliveryId] = useState<string>('');
  const [adjustItemIndex, setAdjustItemIndex] = useState<number>(0);
  const [adjustmentType, setAdjustmentType] = useState<'DEDUCT' | 'ADD'>('DEDUCT');
  const [adjustWeightKg, setAdjustWeightKg] = useState<string>('');
  const [adjustReasonCategory, setAdjustReasonCategory] = useState<string>(ADJUSTMENT_REASONS[0]);
  const [adjustReasonDetails, setAdjustReasonDetails] = useState<string>('');
  const [adjustRemarks, setAdjustRemarks] = useState<string>('');
  const [adjustSubmitting, setAdjustSubmitting] = useState<boolean>(false);
  const [activePreset, setActivePreset] = useState<
    'default' | 'extended' | 'commercial' | 'reconciliation' | 'custom'
  >('default');

  const [deliveryCols, setDeliveryCols] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    DELIVERY_STOCK_COLUMNS.forEach((c) => {
      init[c.key] = c.defaultVisible;
    });
    return init;
  });

  const [qualityCols, setQualityCols] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    QUALITY_STOCK_COLUMNS.forEach((c) => {
      init[c.key] = c.defaultVisible;
    });
    return init;
  });

  const fetchBalances = async () => {
    try {
      setLoading(true);
      const [balData, partyData] = await Promise.all([
        TfoService.getStockBalances(selectedPartyId || undefined),
        TfoService.getParties({ activeOnly: true }),
      ]);
      setBalances(balData);
      setParties(partyData);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to fetch stock balances');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBalances();
  }, [selectedPartyId]);

  const openAdjustModal = (deliveryId?: string) => {
    const firstId = deliveryId || balances?.deliveryWise?.[0]?._id || '';
    setAdjustDeliveryId(firstId);
    setAdjustItemIndex(0);
    setAdjustmentType('DEDUCT');
    setAdjustWeightKg('');
    setAdjustReasonCategory(ADJUSTMENT_REASONS[0]);
    setAdjustReasonDetails('');
    setAdjustRemarks('');
    setAdjustModalOpen(true);
  };

  const selectedAdjustDelivery = useMemo(
    () => balances?.deliveryWise.find((d) => d._id === adjustDeliveryId) || null,
    [balances, adjustDeliveryId],
  );

  const selectedAdjustItem =
    selectedAdjustDelivery?.items?.[adjustItemIndex] || selectedAdjustDelivery?.items?.[0] || null;

  const handleAdjustStockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustDeliveryId) {
      toast.error('Please select a delivery');
      return;
    }
    const weightNum = parseFloat(adjustWeightKg);
    if (!weightNum || weightNum <= 0) {
      toast.error('Please enter a valid positive weight in KG');
      return;
    }
    if (adjustReasonCategory === 'Other' && adjustReasonDetails.trim().length < 3) {
      toast.error('Please enter a manual reason (at least 3 characters)');
      return;
    }

    setAdjustSubmitting(true);
    try {
      await TfoService.adjustDeliveryStock({
        deliveryId: adjustDeliveryId,
        itemIndex: adjustItemIndex,
        adjustmentType,
        weightKg: weightNum,
        reasonCategory: adjustReasonCategory,
        reasonDetails: adjustReasonCategory === 'Other' ? adjustReasonDetails.trim() : '',
        remarks: adjustRemarks.trim(),
      });
      toast.success('Delivered yarn stock adjusted successfully');
      setAdjustModalOpen(false);
      await fetchBalances();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to adjust stock');
    } finally {
      setAdjustSubmitting(false);
    }
  };

  const totalDelivered =
    balances?.deliveryWise.reduce((sum, d) => sum + (d.totalWeightKg || 0), 0) || 0;
  const totalReceived =
    balances?.deliveryWise.reduce((sum, d) => sum + (d.receivedWeightKg || 0), 0) || 0;
  const totalPendingWithoutShortage =
    balances?.deliveryWise.reduce(
      (sum, d) => sum + (d.pendingWithoutShortageKg ?? d.pendingWeightKg ?? 0),
      0,
    ) || Math.max(0, totalDelivered - totalReceived);
  const totalPendingWithShortage =
    balances?.deliveryWise.reduce(
      (sum, d) => sum + (d.pendingWithShortageKg ?? d.pendingWeightKg ?? 0),
      0,
    ) || totalPendingWithoutShortage;

  // Processed Yarn received by TPM breakdown
  const tpmSummary: TFOTpmReceivedSummary[] = useMemo(() => {
    if (balances?.tpmWiseReceived && balances.tpmWiseReceived.length > 0) {
      return balances.tpmWiseReceived;
    }
    // Fallback: derive from qualityWise if payload didn't include tpmWiseReceived
    const map: Record<
      number,
      { tpm: number; receivedWeightKg: number; finishedRolls: number; qualities: any[] }
    > = {};
    (balances?.qualityWise || []).forEach((q) => {
      const tpm = Number(q.requiredTpm || 0);
      if (!map[tpm]) {
        map[tpm] = { tpm, receivedWeightKg: 0, finishedRolls: 0, qualities: [] };
      }
      const rec = Number(q.receivedWeightKg || 0);
      const rolls = Number(q.finishedRolls || 0);
      map[tpm].receivedWeightKg += rec;
      map[tpm].finishedRolls += rolls;
      map[tpm].qualities.push({
        yarnQuality: q.yarnQuality,
        denier: q.denier,
        weightKg: rec,
        rolls,
      });
    });
    return Object.values(map)
      .filter((t) => t.receivedWeightKg > 0 || t.finishedRolls > 0)
      .map((t) => ({
        tpm: t.tpm,
        receivedWeightKg: Math.round(t.receivedWeightKg * 1000) / 1000,
        finishedRolls: t.finishedRolls,
        percentage:
          totalReceived > 0 ? Number(((t.receivedWeightKg / totalReceived) * 100).toFixed(1)) : 0,
        qualities: t.qualities,
      }))
      .sort((a, b) => b.receivedWeightKg - a.receivedWeightKg);
  }, [balances, totalReceived]);

  // Filtered deliveries
  const filteredDeliveries = balances?.deliveryWise.filter((d) => {
    if (!search) return true;
    const term = search.toLowerCase();
    return (
      d.deliveryNumber.toLowerCase().includes(term) ||
      d.partyName.toLowerCase().includes(term) ||
      d.items.some((i) => i.yarnQuality.toLowerCase().includes(term))
    );
  });

  // Filtered qualities
  const filteredQualities = balances?.qualityWise.filter((q) => {
    if (!search) return true;
    const term = search.toLowerCase();
    return (
      q.yarnQuality.toLowerCase().includes(term) ||
      String(q.denier).includes(term) ||
      String(q.requiredTpm).includes(term)
    );
  });

  // Filtered TPM summary
  const filteredTpmSummary = tpmSummary.filter((t) => {
    if (!search) return true;
    const term = search.toLowerCase();
    return (
      String(t.tpm).includes(term) ||
      t.qualities.some(
        (q) =>
          q.yarnQuality.toLowerCase().includes(term) ||
          String(q.denier).includes(term),
      )
    );
  });

  // Preset configuration handlers
  const applyPreset = (preset: 'default' | 'extended' | 'commercial' | 'reconciliation') => {
    setActivePreset(preset);
    if (preset === 'default') {
      const d: Record<string, boolean> = {};
      DELIVERY_STOCK_COLUMNS.forEach((c) => (d[c.key] = c.defaultVisible));
      const q: Record<string, boolean> = {};
      QUALITY_STOCK_COLUMNS.forEach((c) => (q[c.key] = c.defaultVisible));
      setDeliveryCols(d);
      setQualityCols(q);
      toast.success('Applied Default Columns Preset');
    } else if (preset === 'extended') {
      const d: Record<string, boolean> = {};
      DELIVERY_STOCK_COLUMNS.forEach((c) => (d[c.key] = true));
      const q: Record<string, boolean> = {};
      QUALITY_STOCK_COLUMNS.forEach((c) => (q[c.key] = true));
      setDeliveryCols(d);
      setQualityCols(q);
      toast.success('Enabled All Available Columns');
    } else if (preset === 'commercial') {
      const d: Record<string, boolean> = {
        sr: true,
        deliveryNumber: true,
        deliveryDate: true,
        partyName: true,
        specs: false,
        totalWeightKg: true,
        shortagePercentage: true,
        allowableLossKg: true,
        receivedWeightKg: true,
        pendingWithoutShortage: false,
        pendingWithShortage: true,
        receivedRolls: false,
        emptyRollsGiven: false,
        status: true,
      };
      const q: Record<string, boolean> = {
        sr: true,
        yarnQuality: true,
        denier: true,
        requiredTpm: false,
        deliveredWeightKg: true,
        allowableLossKg: true,
        receivedWeightKg: true,
        pendingWithoutShortage: false,
        pendingWithShortage: true,
        finishedRolls: false,
      };
      setDeliveryCols(d);
      setQualityCols(q);
      toast.success('Applied Commercial Settlement Preset');
    } else if (preset === 'reconciliation') {
      const d: Record<string, boolean> = {
        sr: true,
        deliveryNumber: true,
        deliveryDate: false,
        partyName: true,
        specs: true,
        totalWeightKg: true,
        shortagePercentage: true,
        allowableLossKg: true,
        receivedWeightKg: true,
        pendingWithoutShortage: true,
        pendingWithShortage: true,
        receivedRolls: true,
        emptyRollsGiven: false,
        status: false,
      };
      const q: Record<string, boolean> = {
        sr: true,
        yarnQuality: true,
        denier: true,
        requiredTpm: true,
        deliveredWeightKg: true,
        allowableLossKg: true,
        receivedWeightKg: true,
        pendingWithoutShortage: true,
        pendingWithShortage: true,
        finishedRolls: true,
      };
      setDeliveryCols(d);
      setQualityCols(q);
      toast.success('Applied Weight Reconciliation Preset');
    }
  };

  const toggleDeliveryCol = (key: string) => {
    setActivePreset('custom');
    setDeliveryCols((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleQualityCol = (key: string) => {
    setActivePreset('custom');
    setQualityCols((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const setAllDeliveryCols = (visible: boolean) => {
    setActivePreset('custom');
    const updated: Record<string, boolean> = {};
    DELIVERY_STOCK_COLUMNS.forEach((c) => {
      if (!visible && (c.key === 'deliveryNumber' || c.key === 'partyName')) {
        updated[c.key] = true;
      } else {
        updated[c.key] = visible;
      }
    });
    setDeliveryCols(updated);
  };

  const setAllQualityCols = (visible: boolean) => {
    setActivePreset('custom');
    const updated: Record<string, boolean> = {};
    QUALITY_STOCK_COLUMNS.forEach((c) => {
      if (!visible && c.key === 'yarnQuality') {
        updated[c.key] = true;
      } else {
        updated[c.key] = visible;
      }
    });
    setQualityCols(updated);
  };

  const activeDelColCount = Object.values(deliveryCols).filter(Boolean).length;
  const activeQualColCount = Object.values(qualityCols).filter(Boolean).length;

  // Handlers for exporting stock balances
  const handleExportPDF = () => {
    if (!balances || balances.deliveryWise.length === 0) {
      toast.error('No stock balance data to export');
      return;
    }
    const selectedParty = parties.find((p) => p._id === selectedPartyId);
    const partyLabel = selectedParty ? selectedParty.name : 'All TFO Parties';

    exportTfoStockBalancesPDF(
      {
        deliveryWise: filteredDeliveries || [],
        qualityWise: filteredQualities || [],
      },
      user?.factoryName || 'Textile Management Unit',
      partyLabel,
      deliveryCols,
      qualityCols,
    );
    toast.success('Custom Outstanding Stock Balance PDF downloaded');
  };

  const handleExportExcel = () => {
    if (!balances || balances.deliveryWise.length === 0) {
      toast.error('No stock balance data to export');
      return;
    }
    const selectedParty = parties.find((p) => p._id === selectedPartyId);
    const partyLabel = selectedParty ? selectedParty.name : 'All TFO Parties';

    exportTfoStockBalancesExcel(
      {
        deliveryWise: filteredDeliveries || [],
        qualityWise: filteredQualities || [],
      },
      user?.factoryName || 'Textile Management Unit',
      partyLabel,
      deliveryCols,
      qualityCols,
    );
    toast.success('Custom Outstanding Stock Balance Excel downloaded');
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Filters */}
      <div className="bg-slate-900/80 p-4 sm:p-5 rounded-xl border border-slate-800 space-y-4">
        {/* Row 1: Title & Primary Actions */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-white flex items-center gap-2 tracking-tight">
              <Scale className="w-5 h-5 text-cyan-400 shrink-0" />
              <span>TFO Stock Balances</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Real-time delivery-wise and quality-wise outstanding yarn inventory held with twisters
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 w-full xl:w-auto shrink-0">
            <button
              onClick={() => openAdjustModal()}
              disabled={!balances?.deliveryWise?.length}
              className="flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 bg-amber-600/90 hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-xs font-semibold shadow-md shadow-amber-600/20 transition-all"
              title="Adjust or deduct KGs from delivered yarn"
            >
              <Scale className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Adjust Stock</span>
            </button>

            <button
              onClick={() => setCustomModalOpen(true)}
              className="flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 bg-slate-800 hover:bg-cyan-500/20 text-cyan-300 hover:text-cyan-200 border border-slate-700 hover:border-cyan-500/40 rounded-lg text-xs font-semibold transition-all shadow-sm"
              title="Configure visible columns for screen and export report"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="truncate">Custom Columns</span>
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono shrink-0">
                {activeTab === 'DELIVERY'
                  ? `${activeDelColCount}/${DELIVERY_STOCK_COLUMNS.length}`
                  : `${activeQualColCount}/${QUALITY_STOCK_COLUMNS.length}`}
              </span>
            </button>

            <button
              onClick={handleExportPDF}
              className="flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-rose-400 hover:text-rose-300 border border-slate-700 rounded-lg text-xs font-semibold transition-colors"
              title="Download Custom Outstanding Stock Balance Statement PDF"
            >
              <Download className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="truncate">Export PDF</span>
            </button>

            <button
              onClick={handleExportExcel}
              className="flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-emerald-600/20 transition-all"
              title="Download Custom Outstanding Stock Balance Excel"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Export Excel</span>
            </button>
          </div>
        </div>

        {/* Row 2: Search & Filter Toolbar */}
        <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 flex-1 w-full sm:w-auto">
            <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search delivery, party, quality..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg pl-8 pr-3 py-2 focus:ring-1 focus:ring-cyan-500 focus:outline-none"
              />
            </div>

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
          </div>

          <button
            onClick={fetchBalances}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/70 text-xs font-medium transition-colors shrink-0"
            title="Refresh"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <span className="text-xs text-slate-400">Total Raw Yarn Sent</span>
          <div className="text-2xl font-bold text-white mt-1 font-mono">
            {totalDelivered.toLocaleString('en-IN')} <span className="text-sm font-normal text-slate-400">KG</span>
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Total Processed Yarn Received</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-semibold">
              Twisted Yarn
            </span>
          </div>
          <div className="text-2xl font-bold text-emerald-400 mt-1 font-mono">
            {totalReceived.toLocaleString('en-IN', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}{' '}
            <span className="text-sm font-normal text-slate-400">KG</span>
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Pending (Without Shortage)</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 font-semibold">Raw Yarn</span>
          </div>
          <div className="text-2xl font-bold text-cyan-400 mt-1 font-mono">
            {totalPendingWithoutShortage.toLocaleString('en-IN')}{' '}
            <span className="text-sm font-normal text-slate-400">KG</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Physical raw yarn outstanding</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Pending (With Shortage)</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 font-semibold">Net Expected</span>
          </div>
          <div className="text-2xl font-bold text-amber-300 mt-1 font-mono">
            {totalPendingWithShortage.toLocaleString('en-IN')}{' '}
            <span className="text-sm font-normal text-slate-400">KG</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">After deducting process loss</div>
        </div>
      </div>

      {/* Processed Yarn Received by TPM Breakdown Cards */}
      {tpmSummary.length > 0 && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <RotateCw className="w-3.5 h-3.5 text-emerald-400" />
                <span>Processed Yarn Received by TPM Breakdown</span>
                <span className="text-slate-400 font-normal">
                  ({tpmSummary.length} twist specification{tpmSummary.length > 1 ? 's' : ''})
                </span>
              </h3>
            </div>
            <div className="text-xs text-slate-400 font-mono">
              Total Processed Yarn:{' '}
              <strong className="text-emerald-400">
                {totalReceived.toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{' '}
                KG
              </strong>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {tpmSummary.map((t) => (
              <div
                key={t.tpm}
                onClick={() => {
                  setActiveTab('TPM');
                  setSearch(String(t.tpm));
                }}
                className="bg-slate-950/70 border border-slate-800/80 hover:border-emerald-500/50 hover:bg-slate-950/90 rounded-lg p-3 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="px-2 py-0.5 rounded text-xs font-bold bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 font-mono group-hover:border-cyan-400">
                    {t.tpm} TPM
                  </span>
                  <span className="text-[11px] font-mono text-emerald-400 font-semibold">
                    {t.percentage}% of total
                  </span>
                </div>
                <div className="text-xl font-bold text-emerald-400 font-mono mt-1">
                  {t.receivedWeightKg.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{' '}
                  <span className="text-xs font-normal text-slate-400">KG</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                  <span>{t.finishedRolls.toLocaleString('en-IN')} Rolls</span>
                  {t.qualities.length > 0 && (
                    <span
                      className="truncate max-w-[120px] text-[10px] text-slate-500"
                      title={t.qualities
                        .map((q) => `${q.yarnQuality} (${q.denier}D): ${q.weightKg} KG`)
                        .join(', ')}
                    >
                      {t.qualities[0].yarnQuality}
                    </span>
                  )}
                </div>
                {/* Visual percentage progress bar */}
                <div className="w-full bg-slate-800/90 rounded-full h-1.5 mt-2.5 overflow-hidden">
                  <div
                    className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(5, t.percentage))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* View Toggle Tabs */}
      <div className="flex border-b border-slate-800">
        <button
          onClick={() => setActiveTab('DELIVERY')}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'DELIVERY'
              ? 'border-cyan-500 text-cyan-400 bg-cyan-500/10'
              : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
          }`}
        >
          <Send className="w-3.5 h-3.5" />
          <span>Delivery-Wise Outstanding</span>
        </button>
        <button
          onClick={() => setActiveTab('QUALITY')}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'QUALITY'
              ? 'border-cyan-500 text-cyan-400 bg-cyan-500/10'
              : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Quality & TPM Breakdown</span>
        </button>
        <button
          onClick={() => setActiveTab('TPM')}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'TPM'
              ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10'
              : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
          }`}
        >
          <RotateCw className="w-3.5 h-3.5" />
          <span>Processed Yarn by TPM ({tpmSummary.length})</span>
        </button>

        <div className="ml-auto my-auto pb-1.5 shrink-0">
          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
        </div>
      </div>

      {/* Tab 1: Delivery-Wise Table / Card View */}
      {activeTab === 'DELIVERY' && (
        viewMode === 'card' ? (
          loading ? (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500 text-xs">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
              Loading stock balances...
            </div>
          ) : !filteredDeliveries || filteredDeliveries.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500 text-xs">
              No matching deliveries found.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredDeliveries.map((d) => (
                <div
                  key={d._id}
                  className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 shadow-sm hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono font-bold text-sm text-cyan-400">{d.deliveryNumber}</div>
                      <div className="text-xs font-medium text-white mt-0.5">
                        {d.partyName} · <span className="text-slate-400">{formatDateDDMMYY(d.deliveryDate)}</span>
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
                    {d.items?.map((i) => `${i.yarnQuality} ${i.denier}D @ ${i.requiredTpm} TPM`).join(', ')}
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-xs font-mono">
                    <div>
                      <span className="block text-[10px] font-sans uppercase text-slate-500">Delivered</span>
                      <span className="font-bold text-slate-200">{d.totalWeightKg.toLocaleString('en-IN')} KG</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-sans uppercase text-slate-500">Received</span>
                      <span className="font-bold text-emerald-400">{d.receivedWeightKg.toLocaleString('en-IN')} KG</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-sans uppercase text-slate-500">Pending (w/ Sh.)</span>
                      <span className="font-bold text-amber-300">
                        {(d.pendingWithShortageKg ?? d.pendingWeightKg).toLocaleString('en-IN')} KG
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span className="font-mono">
                      Sh: {d.shortagePercentage ?? 0}% · Rolls: {d.receivedRolls}/{d.emptyRollsGiven}
                    </span>
                    <button
                      type="button"
                      onClick={() => openAdjustModal(d._id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-semibold transition-colors"
                    >
                      <Scale className="w-3 h-3" />
                      <span>Adjust</span>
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
                  {deliveryCols.sr && <th className="px-3 py-3 text-center">Sr</th>}
                  {deliveryCols.deliveryNumber && <th className="px-4 py-3">Delivery No</th>}
                  {deliveryCols.deliveryDate && <th className="px-4 py-3">Date</th>}
                  {deliveryCols.partyName && <th className="px-4 py-3">TFO Party</th>}
                  {deliveryCols.specs && <th className="px-4 py-3">Specification</th>}
                  {deliveryCols.totalWeightKg && (
                    <th className="px-4 py-3 text-right">Delivered KG</th>
                  )}
                  {deliveryCols.shortagePercentage && (
                    <th className="px-4 py-3 text-center">Shortage %</th>
                  )}
                  {deliveryCols.allowableLossKg && (
                    <th className="px-4 py-3 text-right text-amber-400">Allowed Loss KG</th>
                  )}
                  {deliveryCols.receivedWeightKg && (
                    <th className="px-4 py-3 text-right">Received KG</th>
                  )}
                  {deliveryCols.pendingWithoutShortage && (
                    <th className="px-4 py-3 text-right text-cyan-400">Without Shortage</th>
                  )}
                  {deliveryCols.pendingWithShortage && (
                    <th className="px-4 py-3 text-right text-amber-300">With Shortage</th>
                  )}
                  {deliveryCols.receivedRolls && (
                    <th className="px-4 py-3 text-right">Rolls Recd</th>
                  )}
                  {deliveryCols.emptyRollsGiven && (
                    <th className="px-4 py-3 text-right text-slate-400">Rolls Given</th>
                  )}
                  {deliveryCols.status && <th className="px-4 py-3 text-center">Status</th>}
                  <th className="px-4 py-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={activeDelColCount + 1} className="text-center py-8 text-slate-500">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
                      Loading stock balances...
                    </td>
                  </tr>
                ) : !filteredDeliveries || filteredDeliveries.length === 0 ? (
                  <tr>
                    <td colSpan={activeDelColCount + 1} className="text-center py-8 text-slate-500">
                      No matching deliveries found.
                    </td>
                  </tr>
                ) : (
                  filteredDeliveries.map((d, idx) => (
                    <tr key={d._id} className="hover:bg-slate-800/40 transition-colors">
                      {deliveryCols.sr && (
                        <td className="px-3 py-3 text-center text-slate-500 font-mono text-[11px]">
                          {idx + 1}
                        </td>
                      )}
                      {deliveryCols.deliveryNumber && (
                        <td className="px-4 py-3 font-mono font-bold text-cyan-400">
                          {d.deliveryNumber}
                        </td>
                      )}
                      {deliveryCols.deliveryDate && (
                        <td className="px-4 py-3 text-slate-300">
                          {formatDateDDMMYY(d.deliveryDate)}
                        </td>
                      )}
                      {deliveryCols.partyName && (
                        <td className="px-4 py-3 font-medium text-white">{d.partyName}</td>
                      )}
                      {deliveryCols.specs && (
                        <td className="px-4 py-3 text-slate-300 max-w-xs truncate">
                          {d.items
                            ?.map((i) => `${i.yarnQuality} ${i.denier}D @ ${i.requiredTpm} TPM`)
                            .join(', ')}
                        </td>
                      )}
                      {deliveryCols.totalWeightKg && (
                        <td className="px-4 py-3 text-right text-slate-200 font-mono">
                          {d.totalWeightKg.toLocaleString('en-IN')} KG
                        </td>
                      )}
                      {deliveryCols.shortagePercentage && (
                        <td className="px-4 py-3 text-center">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                            {d.shortagePercentage !== undefined ? `${d.shortagePercentage}%` : '0%'}
                          </span>
                        </td>
                      )}
                      {deliveryCols.allowableLossKg && (
                        <td className="px-4 py-3 text-right font-mono text-amber-400">
                          {(
                            d.allowableShortageKg ??
                            ((Number(d.totalWeightKg || 0) * Number(d.shortagePercentage || 0)) /
                              100)
                          ).toFixed(2)}{' '}
                          KG
                        </td>
                      )}
                      {deliveryCols.receivedWeightKg && (
                        <td className="px-4 py-3 text-right text-emerald-400 font-mono font-medium">
                          {d.receivedWeightKg.toLocaleString('en-IN')} KG
                        </td>
                      )}
                      {deliveryCols.pendingWithoutShortage && (
                        <td className="px-4 py-3 text-right font-bold text-cyan-400 font-mono">
                          {(d.pendingWithoutShortageKg ?? d.pendingWeightKg).toLocaleString('en-IN')}{' '}
                          KG
                        </td>
                      )}
                      {deliveryCols.pendingWithShortage && (
                        <td className="px-4 py-3 text-right font-bold text-amber-300 font-mono">
                          {(d.pendingWithShortageKg ?? d.pendingWeightKg).toLocaleString('en-IN')} KG
                        </td>
                      )}
                      {deliveryCols.receivedRolls && (
                        <td className="px-4 py-3 text-right text-slate-300 font-mono">
                          {d.receivedRolls}
                        </td>
                      )}
                      {deliveryCols.emptyRollsGiven && (
                        <td className="px-4 py-3 text-right text-slate-400 font-mono">
                          {d.emptyRollsGiven}
                        </td>
                      )}
                      {deliveryCols.status && (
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
                      )}
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => openAdjustModal(d._id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-semibold transition-colors"
                          title="Adjust or deduct delivered yarn KG"
                        >
                          <Scale className="w-3 h-3" />
                          <span>Adjust</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        )
      )}

      {/* Tab 2: Quality & TPM Table / Card View */}
      {activeTab === 'QUALITY' && (
        viewMode === 'card' ? (
          loading ? (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500 text-xs">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
              Loading quality breakdown...
            </div>
          ) : !filteredQualities || filteredQualities.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500 text-xs">
              No matching quality stocks found.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredQualities.map((q, idx) => (
                <div
                  key={`${q.yarnQuality}-${q.denier}-${q.requiredTpm}-${idx}`}
                  className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 shadow-sm hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm text-white">{q.yarnQuality}</div>
                      <div className="text-xs font-mono text-slate-400 mt-0.5">
                        {q.denier}D · {q.requiredTpm} TPM
                      </div>
                    </div>
                    <span className="font-mono text-xs text-slate-300">{q.finishedRolls.toLocaleString('en-IN')} rolls</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-xs font-mono">
                    <div>
                      <span className="block text-[10px] font-sans uppercase text-slate-500">Delivered</span>
                      <span className="font-bold text-slate-200">{q.deliveredWeightKg.toLocaleString('en-IN')} KG</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-sans uppercase text-slate-500">Received</span>
                      <span className="font-bold text-emerald-400">{q.receivedWeightKg.toLocaleString('en-IN')} KG</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-sans uppercase text-slate-500">Pending (w/ Sh.)</span>
                      <span className="font-bold text-amber-300">
                        {(q.pendingWithShortageKg ?? q.pendingWeightKg).toLocaleString('en-IN')} KG
                      </span>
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
                  {qualityCols.sr && <th className="px-3 py-3 text-center">Sr</th>}
                  {qualityCols.yarnQuality && <th className="px-4 py-3">Yarn Quality</th>}
                  {qualityCols.denier && <th className="px-4 py-3">Denier</th>}
                  {qualityCols.requiredTpm && <th className="px-4 py-3">Required TPM</th>}
                  {qualityCols.deliveredWeightKg && (
                    <th className="px-4 py-3 text-right">Delivered KG</th>
                  )}
                  {qualityCols.allowableLossKg && (
                    <th className="px-4 py-3 text-right text-amber-400">Allowed Loss KG</th>
                  )}
                  {qualityCols.receivedWeightKg && (
                    <th className="px-4 py-3 text-right">Received KG</th>
                  )}
                  {qualityCols.pendingWithoutShortage && (
                    <th className="px-4 py-3 text-right text-cyan-400">Without Shortage</th>
                  )}
                  {qualityCols.pendingWithShortage && (
                    <th className="px-4 py-3 text-right text-amber-300">With Shortage</th>
                  )}
                  {qualityCols.finishedRolls && (
                    <th className="px-4 py-3 text-right">Finished Rolls Recd</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={activeQualColCount} className="text-center py-8 text-slate-500">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
                      Loading quality balances...
                    </td>
                  </tr>
                ) : !filteredQualities || filteredQualities.length === 0 ? (
                  <tr>
                    <td colSpan={activeQualColCount} className="text-center py-8 text-slate-500">
                      No quality breakdown data available.
                    </td>
                  </tr>
                ) : (
                  filteredQualities.map((q, idx) => (
                    <tr key={idx} className="hover:bg-slate-800/40 transition-colors">
                      {qualityCols.sr && (
                        <td className="px-3 py-3 text-center text-slate-500 font-mono text-[11px]">
                          {idx + 1}
                        </td>
                      )}
                      {qualityCols.yarnQuality && (
                        <td className="px-4 py-3 font-semibold text-white">{q.yarnQuality}</td>
                      )}
                      {qualityCols.denier && (
                        <td className="px-4 py-3 text-slate-300 font-mono">{q.denier}D</td>
                      )}
                      {qualityCols.requiredTpm && (
                        <td className="px-4 py-3 text-slate-300 font-mono">{q.requiredTpm} TPM</td>
                      )}
                      {qualityCols.deliveredWeightKg && (
                        <td className="px-4 py-3 text-right text-slate-200 font-mono">
                          {q.deliveredWeightKg.toLocaleString('en-IN')} KG
                        </td>
                      )}
                      {qualityCols.allowableLossKg && (
                        <td className="px-4 py-3 text-right font-mono text-amber-400">
                          {(q.allowableShortageKg ?? 0).toFixed(2)} KG
                        </td>
                      )}
                      {qualityCols.receivedWeightKg && (
                        <td className="px-4 py-3 text-right text-emerald-400 font-mono font-medium">
                          {q.receivedWeightKg.toLocaleString('en-IN')} KG
                        </td>
                      )}
                      {qualityCols.pendingWithoutShortage && (
                        <td className="px-4 py-3 text-right font-bold text-cyan-400 font-mono">
                          {(q.pendingWithoutShortageKg ?? q.pendingWeightKg).toLocaleString('en-IN')}{' '}
                          KG
                        </td>
                      )}
                      {qualityCols.pendingWithShortage && (
                        <td className="px-4 py-3 text-right font-bold text-amber-300 font-mono">
                          {(q.pendingWithShortageKg ?? q.pendingWeightKg).toLocaleString('en-IN')} KG
                        </td>
                      )}
                      {qualityCols.finishedRolls && (
                        <td className="px-4 py-3 text-right text-slate-300 font-mono">
                          {q.finishedRolls.toLocaleString('en-IN')}
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        )
      )}

      {/* Tab 3: Processed Yarn by TPM Table / Card View */}
      {activeTab === 'TPM' && (
        viewMode === 'card' ? (
          loading ? (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500 text-xs">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
              Loading TPM breakdown...
            </div>
          ) : !filteredTpmSummary || filteredTpmSummary.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500 text-xs">
              No processed yarn receipts found matching the filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredTpmSummary.map((t) => {
                const avgRollWt =
                  t.finishedRolls > 0 ? (t.receivedWeightKg / t.finishedRolls).toFixed(3) : '—';
                return (
                  <div
                    key={t.tpm}
                    className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 shadow-sm hover:border-slate-700 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center px-2.5 py-1 rounded text-xs font-bold font-mono bg-cyan-500/10 text-cyan-300 border border-cyan-500/30">
                        {t.tpm} TPM
                      </span>
                      <span className="font-mono font-bold text-sm text-emerald-400">
                        {t.receivedWeightKg.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} KG
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-xs font-mono">
                      <div>
                        <span className="block text-[10px] font-sans uppercase text-slate-500">Rolls</span>
                        <span className="text-slate-200">{t.finishedRolls.toLocaleString('en-IN')}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-sans uppercase text-slate-500">Avg Roll</span>
                        <span className="text-slate-300">{avgRollWt !== '—' ? `${avgRollWt} KG` : '—'}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-sans uppercase text-slate-500">Share</span>
                        <span className="text-emerald-300 font-bold">{t.percentage}%</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {t.qualities.map((q, qIdx) => (
                        <span
                          key={qIdx}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 border border-slate-700/80 text-[11px] text-slate-300"
                        >
                          <strong className="text-white">{q.yarnQuality}</strong> ({q.denier}D)
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
          <div className="p-3.5 bg-slate-950/60 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-white flex items-center gap-2">
                <RotateCw className="w-3.5 h-3.5 text-emerald-400" />
                <span>Total Processed Yarn Received — Twist (TPM) Wise Breakdown</span>
              </h4>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Aggregated inventory of twisted yarn lots received from twisters grouped by twists per meter (TPM)
              </p>
            </div>
            <div className="text-xs text-slate-300 font-mono">
              Total Processed Yarn:{' '}
              <strong className="text-emerald-400">
                {totalReceived.toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{' '}
                KG
              </strong>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="px-3 py-3 text-center">Sr</th>
                  <th className="px-4 py-3 text-center">Twist Specification</th>
                  <th className="px-4 py-3 text-right">Received Processed KG</th>
                  <th className="px-4 py-3 text-right">Finished Rolls Recd</th>
                  <th className="px-4 py-3 text-right">Avg Roll Weight</th>
                  <th className="px-4 py-3 text-center">Share of Total (%)</th>
                  <th className="px-4 py-3">Quality & Denier Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-slate-500">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
                      Loading TPM breakdown...
                    </td>
                  </tr>
                ) : !filteredTpmSummary || filteredTpmSummary.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-slate-500">
                      No processed yarn receipts found matching the filter.
                    </td>
                  </tr>
                ) : (
                  <>
                    {filteredTpmSummary.map((t, idx) => {
                      const avgRollWt =
                        t.finishedRolls > 0 ? (t.receivedWeightKg / t.finishedRolls).toFixed(3) : '—';
                      return (
                        <tr key={t.tpm} className="hover:bg-slate-800/40 transition-colors">
                          <td className="px-3 py-3 text-center text-slate-500 font-mono text-[11px]">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className="inline-flex items-center px-2.5 py-1 rounded text-xs font-bold font-mono bg-cyan-500/10 text-cyan-300 border border-cyan-500/30">
                              {t.tpm} TPM
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-emerald-400 font-mono text-sm">
                            {t.receivedWeightKg.toLocaleString('en-IN', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}{' '}
                            KG
                          </td>
                          <td className="px-4 py-3 text-right text-slate-200 font-mono font-medium">
                            {t.finishedRolls.toLocaleString('en-IN')} Rolls
                          </td>
                          <td className="px-4 py-3 text-right text-slate-400 font-mono">
                            {avgRollWt !== '—' ? `${avgRollWt} KG/roll` : '—'}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <div className="w-16 bg-slate-800 rounded-full h-1.5 overflow-hidden">
                                <div
                                  className="bg-emerald-500 h-full rounded-full"
                                  style={{
                                    width: `${Math.min(100, Math.max(5, t.percentage))}%`,
                                  }}
                                />
                              </div>
                              <span className="text-xs font-mono font-bold text-emerald-300">
                                {t.percentage}%
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-300">
                            <div className="flex flex-wrap gap-1.5">
                              {t.qualities.map((q, qIdx) => (
                                <span
                                  key={qIdx}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 border border-slate-700/80 text-[11px]"
                                >
                                  <strong className="text-white">{q.yarnQuality}</strong>
                                  <span className="text-slate-400">({q.denier}D)</span>:
                                  <span className="text-emerald-400 font-mono">
                                    {q.weightKg.toLocaleString('en-IN')} KG
                                  </span>
                                  <span className="text-slate-500 text-[10px]">
                                    ({q.rolls} rolls)
                                  </span>
                                </span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {/* Total Summary Row */}
                    <tr className="bg-slate-950 font-bold border-t-2 border-slate-700">
                      <td className="px-3 py-3 text-center text-slate-400 font-mono text-[11px]">
                        TOTAL
                      </td>
                      <td className="px-4 py-3 text-center text-white font-mono">
                        {filteredTpmSummary.length} Twist Specs
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-400 font-mono text-sm">
                        {filteredTpmSummary
                          .reduce((s, t) => s + t.receivedWeightKg, 0)
                          .toLocaleString('en-IN', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}{' '}
                        KG
                      </td>
                      <td className="px-4 py-3 text-right text-white font-mono">
                        {filteredTpmSummary
                          .reduce((s, t) => s + t.finishedRolls, 0)
                          .toLocaleString('en-IN')}{' '}
                        Rolls
                      </td>
                      <td className="px-4 py-3 text-right text-slate-400 font-mono">
                        {filteredTpmSummary.reduce((s, t) => s + t.finishedRolls, 0) > 0
                          ? (
                              filteredTpmSummary.reduce((s, t) => s + t.receivedWeightKg, 0) /
                              filteredTpmSummary.reduce((s, t) => s + t.finishedRolls, 0)
                            ).toFixed(3) + ' KG/roll'
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-center text-emerald-400 font-mono">100%</td>
                      <td className="px-4 py-3 text-slate-400 text-[11px]">
                        All Received Finished Yarn
                      </td>
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        </div>
        )
      )}

      {/* Custom Columns & Report Settings Modal */}
      {customModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl relative overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-cyan-400" />
                  <span>Customize Stock Balance Report</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Choose which columns to include in your on-screen tables and exported statements
                </p>
              </div>
              <button
                onClick={() => setCustomModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Report Presets Bar */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  Quick Report Presets
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => applyPreset('default')}
                    className={`p-2.5 rounded-lg border text-left text-xs transition-all ${
                      activePreset === 'default'
                        ? 'border-cyan-500 bg-cyan-500/10 text-cyan-300 font-semibold shadow-sm'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    <div className="font-semibold text-white">Default</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">Standard View</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => applyPreset('commercial')}
                    className={`p-2.5 rounded-lg border text-left text-xs transition-all ${
                      activePreset === 'commercial'
                        ? 'border-cyan-500 bg-cyan-500/10 text-cyan-300 font-semibold shadow-sm'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    <div className="font-semibold text-white">Commercial</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">Billing & Shortage</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => applyPreset('reconciliation')}
                    className={`p-2.5 rounded-lg border text-left text-xs transition-all ${
                      activePreset === 'reconciliation'
                        ? 'border-cyan-500 bg-cyan-500/10 text-cyan-300 font-semibold shadow-sm'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    <div className="font-semibold text-white">Reconciliation</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">Physical Balances</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => applyPreset('extended')}
                    className={`p-2.5 rounded-lg border text-left text-xs transition-all ${
                      activePreset === 'extended'
                        ? 'border-cyan-500 bg-cyan-500/10 text-cyan-300 font-semibold shadow-sm'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    <div className="font-semibold text-white">Complete All</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">Every Column</div>
                  </button>
                </div>
              </div>

              {/* Delivery-Wise Columns Config */}
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3.5 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Send className="w-3.5 h-3.5" />
                    <span>Delivery-Wise Report Columns ({activeDelColCount}/{DELIVERY_STOCK_COLUMNS.length})</span>
                  </span>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setAllDeliveryCols(true)}
                      className="text-cyan-400 hover:underline"
                    >
                      Select All
                    </button>
                    <span className="text-slate-600">•</span>
                    <button
                      type="button"
                      onClick={() => setAllDeliveryCols(false)}
                      className="text-slate-400 hover:underline"
                    >
                      Reset Core
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DELIVERY_STOCK_COLUMNS.map((col) => {
                    const isChecked = Boolean(deliveryCols[col.key]);
                    return (
                      <label
                        key={col.key}
                        onClick={() => toggleDeliveryCol(col.key)}
                        className={`flex items-center gap-2.5 p-2 rounded-lg border cursor-pointer select-none transition-all ${
                          isChecked
                            ? 'bg-slate-800/90 border-cyan-500/40 text-white'
                            : 'bg-slate-900/40 border-slate-800/80 text-slate-500 hover:bg-slate-800/50'
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                            isChecked
                              ? 'bg-cyan-600 border-cyan-500 text-white'
                              : 'bg-slate-800 border-slate-700 text-transparent'
                          }`}
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-medium truncate">{col.label}</div>
                          <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                            <span className="capitalize">{col.category}</span>
                            <span>•</span>
                            <span className="font-mono text-slate-400">{col.pdfLabel}</span>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Quality & TPM Columns Config */}
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3.5 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <span className="text-xs font-bold text-teal-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    <span>Quality Breakdown Columns ({activeQualColCount}/{QUALITY_STOCK_COLUMNS.length})</span>
                  </span>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setAllQualityCols(true)}
                      className="text-teal-400 hover:underline"
                    >
                      Select All
                    </button>
                    <span className="text-slate-600">•</span>
                    <button
                      type="button"
                      onClick={() => setAllQualityCols(false)}
                      className="text-slate-400 hover:underline"
                    >
                      Reset Core
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {QUALITY_STOCK_COLUMNS.map((col) => {
                    const isChecked = Boolean(qualityCols[col.key]);
                    return (
                      <label
                        key={col.key}
                        onClick={() => toggleQualityCol(col.key)}
                        className={`flex items-center gap-2.5 p-2 rounded-lg border cursor-pointer select-none transition-all ${
                          isChecked
                            ? 'bg-slate-800/90 border-teal-500/40 text-white'
                            : 'bg-slate-900/40 border-slate-800/80 text-slate-500 hover:bg-slate-800/50'
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                            isChecked
                              ? 'bg-teal-600 border-teal-500 text-white'
                              : 'bg-slate-800 border-slate-700 text-transparent'
                          }`}
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-medium truncate">{col.label}</div>
                          <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                            <span className="capitalize">{col.category}</span>
                            <span>•</span>
                            <span className="font-mono text-slate-400">{col.pdfLabel}</span>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="p-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-950/40">
              <button
                type="button"
                onClick={() => applyPreset('default')}
                className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Factory Defaults</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportPDF}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-rose-400 border border-slate-700 rounded-lg text-xs font-semibold transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Custom PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-emerald-600/20 transition-all"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Download Custom Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCustomModalOpen(false)}
                  className="px-4 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white shadow-md shadow-cyan-600/20"
                >
                  Apply & View
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Adjust Delivered Yarn Stock Modal ─────────────────────────────── */}
      {adjustModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-500/30">
                  <Scale className="w-4 h-4 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Adjust Delivered Yarn Stock</h3>
                  <p className="text-[11px] text-slate-400">
                    Deduct or adjust KGs from a TFO delivery with an audit reason
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAdjustModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAdjustStockSubmit} className="p-5 overflow-y-auto space-y-4">
              {/* Delivery Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Select Delivery *
                </label>
                <select
                  value={adjustDeliveryId}
                  onChange={(e) => {
                    setAdjustDeliveryId(e.target.value);
                    setAdjustItemIndex(0);
                  }}
                  className="w-full bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2.5 focus:ring-1 focus:ring-amber-500 focus:outline-none"
                  required
                >
                  <option value="">-- Choose Delivery --</option>
                  {(balances?.deliveryWise || []).map((d) => {
                    const pending = d.pendingWithoutShortageKg ?? d.pendingWeightKg ?? 0;
                    return (
                      <option key={d._id} value={d._id}>
                        {d.deliveryNumber} · {d.partyName} (Del: {d.totalWeightKg} KG | Pending: {pending} KG)
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Yarn Item Selection (if delivery has items) */}
              {selectedAdjustDelivery && selectedAdjustDelivery.items?.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Yarn Specification *
                  </label>
                  <select
                    value={adjustItemIndex}
                    onChange={(e) => setAdjustItemIndex(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2.5 focus:ring-1 focus:ring-amber-500 focus:outline-none"
                  >
                    {selectedAdjustDelivery.items.map((item, idx) => (
                      <option key={idx} value={idx}>
                        {item.yarnQuality} ({item.denier}D @ {item.requiredTpm} TPM) — {item.weightKg} KG
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Summary Strip for Selected Delivery */}
              {selectedAdjustDelivery && (
                <div className="grid grid-cols-3 gap-2 bg-slate-950/70 border border-slate-800 rounded-xl p-3 text-center">
                  <div>
                    <div className="text-[10px] text-slate-400">Delivered</div>
                    <div className="text-xs font-bold font-mono text-white">
                      {selectedAdjustDelivery.totalWeightKg.toLocaleString('en-IN')} KG
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Received</div>
                    <div className="text-xs font-bold font-mono text-emerald-400">
                      {selectedAdjustDelivery.receivedWeightKg.toLocaleString('en-IN')} KG
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Max Deductible</div>
                    <div className="text-xs font-bold font-mono text-amber-400">
                      {Math.max(
                        0,
                        Math.min(
                          selectedAdjustItem?.weightKg ?? selectedAdjustDelivery.totalWeightKg,
                          selectedAdjustDelivery.totalWeightKg - selectedAdjustDelivery.receivedWeightKg,
                        ),
                      ).toLocaleString('en-IN')}{' '}
                      KG
                    </div>
                  </div>
                </div>
              )}

              {/* Adjustment Type + Weight KG */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Adjustment Type *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAdjustmentType('DEDUCT')}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                        adjustmentType === 'DEDUCT'
                          ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Deduct (- KG)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdjustmentType('ADD')}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                        adjustmentType === 'ADD'
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Add (+ KG)
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Adjustment Weight (KG) *
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    placeholder="e.g. 25.5"
                    value={adjustWeightKg}
                    onChange={(e) => setAdjustWeightKg(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 text-white font-mono text-xs rounded-lg px-3 py-2 focus:ring-1 focus:ring-amber-500 focus:outline-none"
                    required
                  />
                </div>
              </div>

              {/* Reason Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Reason for Adjustment *
                </label>
                <select
                  value={adjustReasonCategory}
                  onChange={(e) => setAdjustReasonCategory(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2.5 focus:ring-1 focus:ring-amber-500 focus:outline-none"
                  required
                >
                  {ADJUSTMENT_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </div>

              {/* Manual Reason Entry when "Other" is selected */}
              {adjustReasonCategory === 'Other' && (
                <div>
                  <label className="block text-xs font-semibold text-amber-300 mb-1.5">
                    Specify Manual Reason *
                  </label>
                  <input
                    type="text"
                    placeholder="Enter reason for adjustment (min 3 characters)..."
                    value={adjustReasonDetails}
                    onChange={(e) => setAdjustReasonDetails(e.target.value)}
                    className="w-full bg-slate-950 border border-amber-500/50 text-white text-xs rounded-lg px-3 py-2.5 focus:ring-1 focus:ring-amber-500 focus:outline-none"
                    required
                  />
                </div>
              )}

              {/* Optional Remarks */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Additional Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Optional party name, buyer reference, or extra remarks..."
                  value={adjustRemarks}
                  onChange={(e) => setAdjustRemarks(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:ring-1 focus:ring-amber-500 focus:outline-none resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setAdjustModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adjustSubmitting}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-semibold text-white shadow-md shadow-amber-600/20 transition-all"
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>{adjustSubmitting ? 'Saving...' : 'Confirm Adjustment'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
