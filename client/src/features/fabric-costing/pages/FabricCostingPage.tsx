import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Calculator,
  RotateCcw,
  Save,
  Trash2,
  Loader2,
  AlertCircle,
  Layers,
  Shirt,
  ArrowUpRight,
  Search,
  IndianRupee,
  FileDown,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { UserRole } from '@/features/auth/types/auth.types';
import { FabricService } from '@/features/fabric/services/fabric.service';
import type { Fabric } from '@/features/fabric/types/fabric.types';
import { YarnService } from '@/features/yarn/services/yarn.service';
import type { Yarn } from '@/features/yarn/types/yarn.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';
import { FabricCostingService } from '../services/fabric-costing.service';
import { calculateFabricCosting } from '../utils/costing-calc';
import { exportFabricCostingPdf } from '../utils/fabric-costing-pdf';
import type { FabricCostingRecord } from '../types/fabric-costing.types';

const formatINR = (val: number, decimals = 2) =>
  `₹${val.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;

export const FabricCostingPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const { user } = useAuth();
  const isLight = actualTheme === 'light';

  const canDelete = Boolean(
    user && [UserRole.SUPER_ADMIN, UserRole.FACTORY_ADMIN, UserRole.MANAGER].includes(user.role),
  );

  // Master data
  const [fabrics, setFabrics] = useState<Fabric[]>([]);
  const [yarns, setYarns] = useState<Yarn[]>([]);
  const [loadingMasters, setLoadingMasters] = useState<boolean>(true);

  // Calculator inputs (strings for clean editing)
  const [selectedFabricId, setSelectedFabricId] = useState<string>('');
  const [warpYarnId, setWarpYarnId] = useState<string>('');
  const [weftYarnId, setWeftYarnId] = useState<string>('');
  const [warpShortagePercent, setWarpShortagePercent] = useState<string>('10');
  const [weftWastagePercent, setWeftWastagePercent] = useState<string>('10');
  const [warpDenier, setWarpDenier] = useState<string>('');
  const [weftDenier, setWeftDenier] = useState<string>('');
  const [warpRate, setWarpRate] = useState<string>('');
  const [weftRate, setWeftRate] = useState<string>('');
  const [ends, setEnds] = useState<string>('');
  const [panno, setPanno] = useState<string>('');
  const [pick, setPick] = useState<string>('');
  const [calculationLength, setCalculationLength] = useState<string>('100');
  const [notes, setNotes] = useState<string>('');

  const [saving, setSaving] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Saved costing records
  const [savedCostings, setSavedCostings] = useState<FabricCostingRecord[]>([]);
  const [loadingSaved, setLoadingSaved] = useState<boolean>(true);
  const [searchSaved, setSearchSaved] = useState<string>('');
  const [viewMode, setViewMode] = useState<ViewMode>('card');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadMasters = useCallback(async () => {
    setLoadingMasters(true);
    try {
      const [fabricRes, yarnRes] = await Promise.all([
        FabricService.getFabrics({ limit: 100, isActive: 'true' }),
        YarnService.getYarns({ limit: 100, isActive: 'true' }),
      ]);
      setFabrics(fabricRes.items || []);
      setYarns(yarnRes.items || []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to load Fabric & Yarn masters');
    } finally {
      setLoadingMasters(false);
    }
  }, []);

  const loadSavedCostings = useCallback(async () => {
    setLoadingSaved(true);
    try {
      const res = await FabricCostingService.list({
        limit: 50,
        search: searchSaved.trim() || undefined,
      });
      setSavedCostings(res.costings || []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to load saved costing records');
    } finally {
      setLoadingSaved(false);
    }
  }, [searchSaved]);

  useEffect(() => {
    void loadMasters();
  }, [loadMasters]);

  useEffect(() => {
    void loadSavedCostings();
  }, [loadSavedCostings]);

  const selectedFabric = useMemo(
    () => fabrics.find((f) => f.id === selectedFabricId) || null,
    [fabrics, selectedFabricId],
  );

  const selectedWarpYarn = useMemo(
    () => yarns.find((y) => y.id === warpYarnId) || null,
    [yarns, warpYarnId],
  );

  const selectedWeftYarn = useMemo(
    () => yarns.find((y) => y.id === weftYarnId) || null,
    [yarns, weftYarnId],
  );

  const handleSelectFabric = (fabricId: string) => {
    setSelectedFabricId(fabricId);
    setValidationError(null);
    const fab = fabrics.find((f) => f.id === fabricId);
    if (!fab) return;

    setPanno(String(fab.panno ?? ''));
    setPick(String(fab.ppi ?? ''));

    if (fab.warpYarnId) {
      setWarpYarnId(fab.warpYarnId);
      const wy = yarns.find((y) => y.id === fab.warpYarnId);
      if (wy) {
        setWarpDenier(String(wy.denier ?? ''));
        if (wy.rateUnit === 'KG' && wy.rate > 0) {
          setWarpRate(String(wy.rate));
        }
      }
    }

    if (fab.weftYarnId) {
      setWeftYarnId(fab.weftYarnId);
      const wfy = yarns.find((y) => y.id === fab.weftYarnId);
      if (wfy) {
        setWeftDenier(String(wfy.denier ?? ''));
        if (wfy.rateUnit === 'KG' && wfy.rate > 0) {
          setWeftRate(String(wfy.rate));
        }
      }
    }
  };

  const handleSelectWarpYarn = (yarnId: string) => {
    setWarpYarnId(yarnId);
    setValidationError(null);
    const y = yarns.find((item) => item.id === yarnId);
    if (y) {
      setWarpDenier(String(y.denier ?? ''));
      if (y.rateUnit === 'KG' && y.rate > 0) {
        setWarpRate(String(y.rate));
      }
    }
  };

  const handleSelectWeftYarn = (yarnId: string) => {
    setWeftYarnId(yarnId);
    setValidationError(null);
    const y = yarns.find((item) => item.id === yarnId);
    if (y) {
      setWeftDenier(String(y.denier ?? ''));
      if (y.rateUnit === 'KG' && y.rate > 0) {
        setWeftRate(String(y.rate));
      }
    }
  };

  const handleReset = () => {
    setSelectedFabricId('');
    setWarpYarnId('');
    setWeftYarnId('');
    setWarpShortagePercent('10');
    setWeftWastagePercent('10');
    setWarpDenier('');
    setWeftDenier('');
    setWarpRate('');
    setWeftRate('');
    setEnds('');
    setPanno('');
    setPick('');
    setCalculationLength('100');
    setNotes('');
    setValidationError(null);
  };

  const calc = useMemo(() => {
    return calculateFabricCosting({
      warpDenier: Number(warpDenier) || 0,
      weftDenier: Number(weftDenier) || 0,
      warpRate: Number(warpRate) || 0,
      weftRate: Number(weftRate) || 0,
      warpShortagePercent: warpShortagePercent.trim() === '' ? 0 : Number(warpShortagePercent) || 0,
      weftWastagePercent: weftWastagePercent.trim() === '' ? 0 : Number(weftWastagePercent) || 0,
      ends: Number(ends) || 0,
      panno: Number(panno) || 0,
      pick: Number(pick) || 0,
      calculationLength: Number(calculationLength) || 0,
    });
  }, [
    warpDenier,
    weftDenier,
    warpRate,
    weftRate,
    warpShortagePercent,
    weftWastagePercent,
    ends,
    panno,
    pick,
    calculationLength,
  ]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!selectedFabricId) {
      setValidationError('Please select a Fabric Quality from Fabric Master.');
      return;
    }
    if (!warpYarnId || !weftYarnId) {
      setValidationError('Please select both Warp Yarn and Weft Yarn.');
      return;
    }

    const nWarpDenier = Number(warpDenier);
    const nWeftDenier = Number(weftDenier);
    const nWarpRate = warpRate.trim() === '' ? 0 : Number(warpRate);
    const nWeftRate = weftRate.trim() === '' ? 0 : Number(weftRate);
    const nWarpShortage = warpShortagePercent.trim() === '' ? 0 : Number(warpShortagePercent);
    const nWeftWastage = weftWastagePercent.trim() === '' ? 0 : Number(weftWastagePercent);
    const nEnds = Number(ends);
    const nPanno = Number(panno);
    const nPick = Number(pick);
    const nLength = Number(calculationLength);

    if (!Number.isFinite(nWarpDenier) || nWarpDenier <= 0) {
      setValidationError('Warp Denier must be greater than 0.');
      return;
    }
    if (!Number.isFinite(nWeftDenier) || nWeftDenier <= 0) {
      setValidationError('Weft Denier must be greater than 0.');
      return;
    }
    if (!Number.isInteger(nEnds) || nEnds <= 0) {
      setValidationError('Ends must be a whole number greater than 0.');
      return;
    }
    if (!Number.isFinite(nPanno) || nPanno <= 0) {
      setValidationError('Panno must be greater than 0.');
      return;
    }
    if (!Number.isFinite(nPick) || nPick <= 0) {
      setValidationError('Pick must be greater than 0.');
      return;
    }
    if (!Number.isFinite(nLength) || nLength <= 0) {
      setValidationError('Calculation Length must be greater than 0 meters.');
      return;
    }
    if (!Number.isFinite(nWarpShortage) || nWarpShortage < 0 || !Number.isFinite(nWeftWastage) || nWeftWastage < 0) {
      setValidationError('Shortage / Wastage percentage cannot be negative.');
      return;
    }
    if (!Number.isFinite(nWarpRate) || nWarpRate < 0 || !Number.isFinite(nWeftRate) || nWeftRate < 0) {
      setValidationError('Yarn rates cannot be negative.');
      return;
    }

    setSaving(true);
    try {
      await FabricCostingService.create({
        fabricId: selectedFabricId,
        warpYarnId,
        weftYarnId,
        warpDenier: nWarpDenier,
        weftDenier: nWeftDenier,
        warpRate: nWarpRate,
        weftRate: nWeftRate,
        warpShortagePercent: nWarpShortage,
        weftWastagePercent: nWeftWastage,
        ends: nEnds,
        panno: nPanno,
        pick: nPick,
        calculationLength: nLength,
        notes: notes.trim() || undefined,
      });
      toast.success('Fabric costing calculation saved');
      void loadSavedCostings();
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to save fabric costing';
      setValidationError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleLoadRecord = (rec: FabricCostingRecord) => {
    setSelectedFabricId(rec.fabricId);
    setWarpYarnId(rec.warpYarnId);
    setWeftYarnId(rec.weftYarnId);
    setWarpDenier(String(rec.warpDenier));
    setWeftDenier(String(rec.weftDenier));
    setWarpRate(String(rec.warpRate));
    setWeftRate(String(rec.weftRate));
    setWarpShortagePercent(String(rec.warpShortagePercent));
    setWeftWastagePercent(String(rec.weftWastagePercent));
    setEnds(String(rec.ends));
    setPanno(String(rec.panno));
    setPick(String(rec.pick));
    setCalculationLength(String(rec.calculationLength));
    setNotes(rec.notes || '');
    setValidationError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast.success(`Loaded ${rec.fabricNameSnapshot} costing into calculator`);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this saved costing calculation?')) return;
    setDeletingId(id);
    try {
      await FabricCostingService.remove(id);
      toast.success('Costing record deleted');
      void loadSavedCostings();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to delete costing record');
    } finally {
      setDeletingId(null);
    }
  };

  const cardBg = isLight
    ? 'bg-white border-[#E6E0D8] text-[#30251F]'
    : 'bg-slate-900 border-slate-800 text-slate-100';

  const labelCls = `block text-xs font-medium mb-1.5 ${
    isLight ? 'text-[#49372B]' : 'text-slate-300'
  }`;

  const inputCls = `w-full rounded-lg border px-3 py-2.5 sm:py-2 text-sm sm:text-xs font-medium min-h-[42px] sm:min-h-0 focus:outline-none focus:ring-2 ${
    isLight
      ? 'border-[#D8CEC3] bg-[#F7F5F0] text-[#30251F] focus:border-[#49372B] focus:ring-[#B08D62]/30'
      : 'border-slate-700 bg-slate-950 text-slate-100 focus:border-emerald-400 focus:ring-emerald-400/20'
  }`;

  const numInputCls = `${inputCls} text-right font-mono tabular-nums`;

  return (
    <div className="max-w-[1440px] mx-auto p-3 sm:p-6 space-y-4 sm:space-y-6">
      {/* ── TOP: Header & Quality Selection ────────────────────────────────── */}
      <div className={`rounded-2xl border p-4 sm:p-6 shadow-xs space-y-4 ${cardBg}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className={`text-lg sm:text-2xl font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
              <Calculator className={`w-5 h-5 sm:w-6 sm:h-6 shrink-0 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
              <span>Fabric Costing Calculator</span>
            </h1>
            <p className={`text-xs sm:text-sm mt-1 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              Estimate warp &amp; weft yarn consumption (KG) and fabric material cost per meter from master specifications.
            </p>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2.5 sm:py-2 text-xs font-semibold transition-colors cursor-pointer w-full sm:w-auto shrink-0 ${
              isLight
                ? 'bg-[#F7F5F0] border-[#D8CEC3] text-[#49372B] hover:bg-[#EFE9E0]'
                : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Calculator</span>
          </button>
        </div>

        {/* Quality Selection + Auto-Populated Parameters */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-dashed border-[#E6E0D8]/60 dark:border-slate-800">
          <div className="lg:col-span-5">
            <label className={labelCls}>
              Select Fabric Quality (Fabric Master) *
            </label>
            <select
              value={selectedFabricId}
              onChange={(e) => handleSelectFabric(e.target.value)}
              disabled={loadingMasters}
              className={inputCls}
            >
              <option value="">
                {loadingMasters ? 'Loading qualities...' : '-- Select Fabric Quality --'}
              </option>
              {fabrics.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.code})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className={`rounded-xl border px-3 py-2 ${isLight ? 'bg-[#F7F5F0] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'}`}>
              <span className="block text-[10px] uppercase tracking-wider opacity-70">Quality Code</span>
              <span className="text-xs font-bold font-mono mt-0.5 block truncate">
                {selectedFabric ? selectedFabric.code : '—'}
              </span>
            </div>
            <div className={`rounded-xl border px-3 py-2 ${isLight ? 'bg-[#F7F5F0] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'}`}>
              <span className="block text-[10px] uppercase tracking-wider opacity-70">Panno</span>
              <span className="text-xs font-bold font-mono mt-0.5 block">
                {selectedFabric ? selectedFabric.panno : '—'}
              </span>
            </div>
            <div className={`rounded-xl border px-3 py-2 ${isLight ? 'bg-[#F7F5F0] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'}`}>
              <span className="block text-[10px] uppercase tracking-wider opacity-70">Pick (PPI)</span>
              <span className="text-xs font-bold font-mono mt-0.5 block">
                {selectedFabric ? selectedFabric.ppi : '—'}
              </span>
            </div>
            <div className={`rounded-xl border px-3 py-2 ${isLight ? 'bg-[#F7F5F0] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'}`}>
              <span className="block text-[10px] uppercase tracking-wider opacity-70">Master Wastage</span>
              <span className="text-xs font-bold font-mono mt-0.5 block">
                {selectedFabric ? `${selectedFabric.wastagePercent}%` : '—'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {validationError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-500 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{validationError}</span>
          </div>
        )}

        {/* ── MIDDLE: Side-by-Side Warp & Weft Costing Cards ─────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {/* WARP COSTING CARD */}
          <div className={`rounded-2xl border p-4 sm:p-6 shadow-xs space-y-4 ${cardBg}`}>
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E6E0D8]/70 dark:border-slate-800">
              <div className="flex items-start gap-2 min-w-0">
                <span className={`p-2 rounded-lg shrink-0 ${isLight ? 'bg-[#F7F5F0] text-[#49372B]' : 'bg-slate-800 text-amber-400'}`}>
                  <Layers className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-semibold">Warp Yarn Costing</h2>
                  <p className={`text-[11px] ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                    Warp yarn consumption &amp; cost
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className={`text-[10px] uppercase font-semibold block ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                  Warp Cost
                </span>
                <span className={`text-sm font-bold font-mono ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}>
                  {formatINR(calc.warpCost)}
                </span>
              </div>
            </div>

            <div>
              <label className={labelCls}>Warp Yarn (Yarn Master) *</label>
              <select
                value={warpYarnId}
                onChange={(e) => handleSelectWarpYarn(e.target.value)}
                className={inputCls}
                required
              >
                <option value="">-- Select Warp Yarn --</option>
                {yarns.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name} — {y.denier}D ({y.yarnType}) · ₹{y.rate}/{y.rateUnit}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
              <div>
                <label className={labelCls}>Shortage / Wastage (%)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="10"
                  value={warpShortagePercent}
                  onChange={(e) => setWarpShortagePercent(e.target.value)}
                  className={numInputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Warp Denier *</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  placeholder="e.g. 30"
                  value={warpDenier}
                  onChange={(e) => setWarpDenier(e.target.value)}
                  className={numInputCls}
                  required
                />
              </div>

              <div>
                <label className={labelCls}>Yarn Rate (₹ / KG) *</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={warpRate}
                  onChange={(e) => setWarpRate(e.target.value)}
                  className={numInputCls}
                  required
                />
              </div>

              <div>
                <label className={labelCls}>Ends *</label>
                <input
                  type="number"
                  inputMode="numeric"
                  step="1"
                  min="1"
                  placeholder="e.g. 4000"
                  value={ends}
                  onChange={(e) => setEnds(e.target.value)}
                  className={numInputCls}
                  required
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Calculation Length (Meters) *</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                placeholder="100"
                value={calculationLength}
                onChange={(e) => setCalculationLength(e.target.value)}
                className={numInputCls}
                required
              />
            </div>

            <div className={`rounded-xl border p-3 flex items-center justify-between text-xs ${
              isLight ? 'bg-[#F7F5F0] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'
            }`}>
              <span className="font-medium">Estimated Warp Consumption:</span>
              <span className="font-mono font-bold text-sm">{calc.warpKg.toFixed(4)} KG</span>
            </div>
          </div>

          {/* WEFT COSTING CARD */}
          <div className={`rounded-2xl border p-4 sm:p-6 shadow-xs space-y-4 ${cardBg}`}>
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E6E0D8]/70 dark:border-slate-800">
              <div className="flex items-start gap-2 min-w-0">
                <span className={`p-2 rounded-lg shrink-0 ${isLight ? 'bg-[#F7F5F0] text-[#49372B]' : 'bg-slate-800 text-cyan-400'}`}>
                  <Shirt className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-semibold">Weft Yarn Costing</h2>
                  <p className={`text-[11px] ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                    Weft yarn consumption &amp; cost
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className={`text-[10px] uppercase font-semibold block ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                  Weft Cost
                </span>
                <span className={`text-sm font-bold font-mono ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}>
                  {formatINR(calc.weftCost)}
                </span>
              </div>
            </div>

            <div>
              <label className={labelCls}>Weft Yarn (Yarn Master) *</label>
              <select
                value={weftYarnId}
                onChange={(e) => handleSelectWeftYarn(e.target.value)}
                className={inputCls}
                required
              >
                <option value="">-- Select Weft Yarn --</option>
                {yarns.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name} — {y.denier}D ({y.yarnType}) · ₹{y.rate}/{y.rateUnit}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
              <div>
                <label className={labelCls}>Wastage (%)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="10"
                  value={weftWastagePercent}
                  onChange={(e) => setWeftWastagePercent(e.target.value)}
                  className={numInputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Weft Denier *</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  placeholder="e.g. 50"
                  value={weftDenier}
                  onChange={(e) => setWeftDenier(e.target.value)}
                  className={numInputCls}
                  required
                />
              </div>

              <div>
                <label className={labelCls}>Yarn Rate (₹ / KG) *</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={weftRate}
                  onChange={(e) => setWeftRate(e.target.value)}
                  className={numInputCls}
                  required
                />
              </div>

              <div>
                <label className={labelCls}>Panno *</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  placeholder="e.g. 60"
                  value={panno}
                  onChange={(e) => setPanno(e.target.value)}
                  className={numInputCls}
                  required
                />
              </div>

              <div>
                <label className={labelCls}>Pick (PPI) *</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  placeholder="e.g. 70"
                  value={pick}
                  onChange={(e) => setPick(e.target.value)}
                  className={numInputCls}
                  required
                />
              </div>

              <div>
                <label className={labelCls}>Calc. Length (m)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  value={calculationLength}
                  onChange={(e) => setCalculationLength(e.target.value)}
                  className={numInputCls}
                  required
                />
              </div>
            </div>

            <div className={`rounded-xl border p-3 flex items-center justify-between text-xs ${
              isLight ? 'bg-[#F7F5F0] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'
            }`}>
              <span className="font-medium">Estimated Weft Consumption:</span>
              <span className="font-mono font-bold text-sm">{calc.weftKg.toFixed(4)} KG</span>
            </div>
          </div>
        </div>

        {/* ── BOTTOM: Prominent Costing Results Summary Card ─────────────────── */}
        <div
          className={`rounded-2xl border-2 p-4 sm:p-6 shadow-sm space-y-4 sm:space-y-5 ${
            isLight
              ? 'bg-white border-[#B08D62] text-[#30251F]'
              : 'bg-slate-900 border-emerald-500/40 text-white'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E6E0D8] dark:border-slate-800">
            <div className="flex items-center gap-2">
              <IndianRupee className={`w-5 h-5 shrink-0 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
              <h2 className="text-base sm:text-lg font-bold">Costing Results Summary</h2>
            </div>
            <span className={`text-xs font-mono ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              Calculated for {Number(calculationLength) || 0} meters
            </span>
          </div>

          {/* Main KPI Results */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-3">
            <div className={`rounded-xl border p-3 sm:p-3.5 min-w-0 ${isLight ? 'bg-[#F7F5F0] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'}`}>
              <span className="block text-[10px] uppercase font-semibold opacity-75">Total Warp KG</span>
              <span className="text-sm sm:text-base font-bold font-mono mt-1 block truncate">{calc.warpKg.toFixed(4)}</span>
            </div>
            <div className={`rounded-xl border p-3 sm:p-3.5 min-w-0 ${isLight ? 'bg-[#F7F5F0] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'}`}>
              <span className="block text-[10px] uppercase font-semibold opacity-75">Total Weft KG</span>
              <span className="text-sm sm:text-base font-bold font-mono mt-1 block truncate">{calc.weftKg.toFixed(4)}</span>
            </div>
            <div className={`rounded-xl border p-3 sm:p-3.5 min-w-0 ${isLight ? 'bg-[#F7F5F0] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'}`}>
              <span className="block text-[10px] uppercase font-semibold opacity-75">Total Yarn KG</span>
              <span className="text-sm sm:text-base font-bold font-mono mt-1 block truncate">{calc.totalYarnKg.toFixed(4)}</span>
            </div>
            <div className={`rounded-xl border p-3 sm:p-3.5 min-w-0 ${isLight ? 'bg-[#F7F5F0] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'}`}>
              <span className="block text-[10px] uppercase font-semibold opacity-75">Warp Cost</span>
              <span className="text-sm sm:text-base font-bold font-mono mt-1 block truncate">{formatINR(calc.warpCost)}</span>
            </div>
            <div className={`rounded-xl border p-3 sm:p-3.5 min-w-0 ${isLight ? 'bg-[#F7F5F0] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'}`}>
              <span className="block text-[10px] uppercase font-semibold opacity-75">Weft Cost</span>
              <span className="text-sm sm:text-base font-bold font-mono mt-1 block truncate">{formatINR(calc.weftCost)}</span>
            </div>
            <div className={`rounded-xl border p-3 sm:p-3.5 min-w-0 ${isLight ? 'bg-[#F7F5F0] border-[#B08D62]' : 'bg-slate-950 border-slate-700'}`}>
              <span className="block text-[10px] uppercase font-semibold opacity-75">Total Yarn Cost</span>
              <span className="text-sm sm:text-base font-bold font-mono mt-1 block truncate">{formatINR(calc.totalYarnCost)}</span>
            </div>
            <div
              className={`rounded-xl border p-3.5 col-span-2 sm:col-span-2 lg:col-span-1 ${
                isLight
                  ? 'bg-[#49372B] border-[#49372B] text-white'
                  : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
              }`}
            >
              <span className="block text-[10px] uppercase font-semibold opacity-85">Cost / Meter</span>
              <span className="text-lg font-bold font-mono mt-1 block">
                {formatINR(calc.costPerMeter, 2)}
              </span>
            </div>
          </div>

          {/* Fabric Parameters Snapshot */}
          <div className={`rounded-xl border p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 text-xs ${
            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
          }`}>
            <div><span className="block text-[10px] opacity-70">Fabric Quality</span><strong>{selectedFabric?.name || '—'}</strong></div>
            <div><span className="block text-[10px] opacity-70">Warp Yarn</span><strong>{selectedWarpYarn?.name || '—'}</strong></div>
            <div><span className="block text-[10px] opacity-70">Weft Yarn</span><strong>{selectedWeftYarn?.name || '—'}</strong></div>
            <div><span className="block text-[10px] opacity-70">Denier (W / Wf)</span><strong className="font-mono">{warpDenier || '—'} / {weftDenier || '—'}</strong></div>
            <div><span className="block text-[10px] opacity-70">Ends · Panno · Pick</span><strong className="font-mono">{ends || '—'} · {panno || '—'} · {pick || '—'}</strong></div>
            <div><span className="block text-[10px] opacity-70">Shortage / Wastage</span><strong className="font-mono">{warpShortagePercent || 0}% / {weftWastagePercent || 0}%</strong></div>
          </div>

          {/* Notes & Save Action */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
            <div className="flex-1">
              <label className={labelCls}>Optional Notes / Remarks</label>
              <input
                type="text"
                placeholder="Optional costing note (e.g., buyer quote, season, reed space)..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={500}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 w-full sm:w-auto shrink-0">
              <button
                type="button"
                onClick={handleReset}
                className={`inline-flex items-center justify-center rounded-lg border px-4 py-2.5 sm:py-2 text-xs font-semibold cursor-pointer ${
                  isLight
                    ? 'bg-white border-[#D8CEC3] text-[#30251F] hover:bg-[#F7F5F0]'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Reset
              </button>
              <button
                type="submit"
                disabled={saving}
                className={`inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 sm:py-2 text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                  isLight
                    ? 'bg-[#49372B] text-white hover:bg-[#30251F]'
                    : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                }`}
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>Save Costing</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* ── SAVED COSTING RECORDS ──────────────────────────────────────────── */}
      <div className={`rounded-2xl border p-4 sm:p-6 shadow-xs space-y-4 ${cardBg}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold">Saved Costing Calculations</h2>
            <p className={`text-xs ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              Previously saved fabric costing snapshots ({savedCostings.length})
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative">
              <Search className={`w-3.5 h-3.5 absolute left-3 top-3 sm:top-2.5 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`} />
              <input
                type="text"
                placeholder="Search quality or yarn..."
                value={searchSaved}
                onChange={(e) => setSearchSaved(e.target.value)}
                className={`pl-8 ${inputCls} sm:w-56`}
              />
            </div>
            <ViewModeToggle mode={viewMode} onChange={setViewMode} className="w-full sm:w-auto justify-center" />
          </div>
        </div>

        {loadingSaved ? (
          <div className="py-10 text-center">
            <Loader2 className={`w-6 h-6 animate-spin mx-auto mb-2 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
            <p className="text-xs opacity-75">Loading saved costings...</p>
          </div>
        ) : savedCostings.length === 0 ? (
          <div className="py-10 text-center text-xs opacity-75">
            No saved fabric costing calculations yet. Use the calculator above and click "Save Costing".
          </div>
        ) : viewMode === 'card' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
            {savedCostings.map((c) => (
              <div key={c.id} className={`rounded-xl border p-3.5 sm:p-4 space-y-3 ${isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{c.fabricNameSnapshot}</div>
                    <div className={`text-[11px] font-mono truncate ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                      {c.fabricCodeSnapshot} · {formatDateDDMMYY(c.createdAt)}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold shrink-0 ${
                      isLight ? 'bg-[#49372B] text-white' : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {formatINR(c.costPerMeter, 2)}/m
                  </span>
                </div>

                <div className={`grid grid-cols-2 gap-2 pt-2 border-t text-xs ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
                  <div><span className="text-[10px] opacity-70 block">Warp</span>{c.warpYarnNameSnapshot} ({c.warpDenier}D)</div>
                  <div><span className="text-[10px] opacity-70 block">Weft</span>{c.weftYarnNameSnapshot} ({c.weftDenier}D)</div>
                  <div><span className="text-[10px] opacity-70 block">Total Yarn KG</span><span className="font-mono font-bold">{c.totalYarnKg.toFixed(4)} kg</span></div>
                  <div><span className="text-[10px] opacity-70 block">Total Cost ({c.calculationLength}m)</span><span className="font-mono font-bold">{formatINR(c.totalYarnCost)}</span></div>
                </div>

                <div className={`pt-2 border-t flex items-center justify-between gap-2 ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
                  <button
                    type="button"
                    onClick={() => handleLoadRecord(c)}
                    className={`inline-flex items-center gap-1 text-xs font-semibold cursor-pointer ${
                      isLight ? 'text-[#49372B] hover:underline' : 'text-emerald-400 hover:underline'
                    }`}
                  >
                    <span>Load in Calculator</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          exportFabricCostingPdf(c, user?.factoryName);
                        } catch {
                          toast.error('Failed to generate PDF');
                        }
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        isLight
                          ? 'bg-[#F7F5F0] text-[#49372B] border border-[#D8CEC3] hover:bg-[#EFE9E0]'
                          : 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700'
                      }`}
                      title="Download PDF"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        disabled={deletingId === c.id}
                        onClick={() => void handleDelete(c.id)}
                        className="p-1.5 rounded-md text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        title="Delete costing"
                      >
                        {deletingId === c.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#E6E0D8] dark:border-slate-800">
            <table className="w-full text-left text-xs min-w-[900px]">
              <thead className={isLight ? 'bg-[#49372B] text-white' : 'bg-slate-950 text-slate-300'}>
                <tr>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Fabric Quality</th>
                  <th className="px-3 py-2.5">Warp / Weft</th>
                  <th className="px-3 py-2.5 text-right">Ends · Panno · Pick</th>
                  <th className="px-3 py-2.5 text-right">Length (m)</th>
                  <th className="px-3 py-2.5 text-right">Total KG</th>
                  <th className="px-3 py-2.5 text-right">Total Cost</th>
                  <th className="px-3 py-2.5 text-right">Cost / Meter</th>
                  <th className="px-3 py-2.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E0D8] dark:divide-slate-800">
                {savedCostings.map((c) => (
                  <tr key={c.id} className={isLight ? 'hover:bg-[#F7F5F0]' : 'hover:bg-slate-800/40'}>
                    <td className="px-3 py-2.5 font-mono">{formatDateDDMMYY(c.createdAt)}</td>
                    <td className="px-3 py-2.5 font-semibold">{c.fabricNameSnapshot} ({c.fabricCodeSnapshot})</td>
                    <td className="px-3 py-2.5">{c.warpYarnNameSnapshot} / {c.weftYarnNameSnapshot}</td>
                    <td className="px-3 py-2.5 text-right font-mono">{c.ends} · {c.panno} · {c.pick}</td>
                    <td className="px-3 py-2.5 text-right font-mono">{c.calculationLength}</td>
                    <td className="px-3 py-2.5 text-right font-mono">{c.totalYarnKg.toFixed(4)}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold">{formatINR(c.totalYarnCost)}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold">{formatINR(c.costPerMeter, 2)}</td>
                    <td className="px-3 py-2.5 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleLoadRecord(c)}
                          className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                            isLight ? 'bg-[#F7F5F0] text-[#49372B] hover:bg-[#EFE9E0]' : 'bg-slate-800 text-emerald-400'
                          }`}
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              exportFabricCostingPdf(c, user?.factoryName);
                            } catch {
                              toast.error('Failed to generate PDF');
                            }
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                            isLight
                              ? 'bg-[#49372B] text-white hover:bg-[#30251F]'
                              : 'bg-slate-700 text-slate-100 hover:bg-slate-600'
                          }`}
                          title="Download PDF"
                        >
                          <FileDown className="w-3 h-3" />
                          <span>PDF</span>
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            disabled={deletingId === c.id}
                            onClick={() => void handleDelete(c.id)}
                            className="p-1 text-rose-500 hover:bg-rose-500/10 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
