import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Calculator,
  Layers,
  Shirt,
  RotateCcw,
  Loader2,
  Scale,
  Save,
  AlertCircle,
  Trash2,
  ArrowUpRight,
  Search,
  Cpu,
  CheckSquare,
  Square,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { UserRole } from '@/features/auth/types/auth.types';
import { FabricService } from '../services/fabric.service';
import type { Fabric } from '../types/fabric.types';
import { YarnService } from '@/features/yarn/services/yarn.service';
import type { Yarn } from '@/features/yarn/types/yarn.types';
import { MachineService } from '@/features/machine/services/machine.service';
import type { Machine } from '@/features/machine/types/machine.types';
import { calculateFabricCosting } from '@/features/fabric-costing/utils/costing-calc';
import { FabricCostingService } from '@/features/fabric-costing/services/fabric-costing.service';
import type { FabricCostingRecord } from '@/features/fabric-costing/types/fabric-costing.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';

const YARN_REQ_TAG = '[Yarn Requirement]';

export const FabricYarnRequirementPanel: React.FC = () => {
  const { actualTheme } = useTheme();
  const { user } = useAuth();
  const isLight = actualTheme === 'light';

  const canDelete = Boolean(
    user && [UserRole.SUPER_ADMIN, UserRole.FACTORY_ADMIN, UserRole.MANAGER].includes(user.role),
  );

  const [fabrics, setFabrics] = useState<Fabric[]>([]);
  const [yarns, setYarns] = useState<Yarn[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [loadingMasters, setLoadingMasters] = useState<boolean>(true);

  const [calcMode, setCalcMode] = useState<'fabric' | 'machine-weft'>('fabric');
  const [selectedMachineWeftYarnId, setSelectedMachineWeftYarnId] = useState<string>('');
  const [selectedMachineIds, setSelectedMachineIds] = useState<string[]>([]);
  const [machineWeftShortage, setMachineWeftShortage] = useState<string>('5');

  const [selectedFabricId, setSelectedFabricId] = useState<string>('');
  const [warpYarnId, setWarpYarnId] = useState<string>('');
  const [weftYarnId, setWeftYarnId] = useState<string>('');
  const [warpShortagePercent, setWarpShortagePercent] = useState<string>('10');
  const [weftWastagePercent, setWeftWastagePercent] = useState<string>('10');
  const [warpDenier, setWarpDenier] = useState<string>('');
  const [weftDenier, setWeftDenier] = useState<string>('');
  const [ends, setEnds] = useState<string>('');
  const [panno, setPanno] = useState<string>('');
  const [pick, setPick] = useState<string>('');
  const [lengthMeters, setLengthMeters] = useState<string>('1000');
  const [notes, setNotes] = useState<string>('');

  const [saving, setSaving] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [savedRecords, setSavedRecords] = useState<FabricCostingRecord[]>([]);
  const [loadingSaved, setLoadingSaved] = useState<boolean>(true);
  const [searchSaved, setSearchSaved] = useState<string>('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadMasters = useCallback(async () => {
    setLoadingMasters(true);
    try {
      const [fabricRes, yarnRes, machineRes] = await Promise.all([
        FabricService.getFabrics({ limit: 100, isActive: 'true' }),
        YarnService.getYarns({ limit: 100, isActive: 'true' }),
        MachineService.getMachines({ isActive: true, limit: 200, sortBy: 'machineNumber', sortOrder: 'asc' }),
      ]);
      setFabrics(fabricRes.items || []);
      setYarns(yarnRes.items || []);
      setMachines(machineRes.machines || []);
    } catch {
      toast.error('Failed to load Fabric, Yarn & Machine master records');
    } finally {
      setLoadingMasters(false);
    }
  }, []);

  useEffect(() => {
    void loadMasters();
  }, [loadMasters]);

  const loadSaved = useCallback(async () => {
    setLoadingSaved(true);
    try {
      const res = await FabricCostingService.list({
        limit: 50,
        search: searchSaved.trim() || undefined,
      });
      const filtered = (res.costings || []).filter(
        (r) => r.notes?.startsWith(YARN_REQ_TAG) || (r.warpRate === 0 && r.weftRate === 0),
      );
      setSavedRecords(filtered);
    } catch {
      toast.error('Failed to load saved yarn requirements');
    } finally {
      setLoadingSaved(false);
    }
  }, [searchSaved]);

  useEffect(() => {
    void loadSaved();
  }, [loadSaved]);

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
    const fabric = fabrics.find((f) => f.id === fabricId);
    if (!fabric) return;

    setPanno(String(fabric.panno ?? ''));
    setPick(String(fabric.ppi ?? ''));

    const wastage =
      typeof fabric.wastagePercent === 'number' && fabric.wastagePercent >= 0
        ? String(fabric.wastagePercent)
        : '10';
    setWarpShortagePercent(wastage);
    setWeftWastagePercent(wastage);

    if (fabric.warpYarnId) {
      setWarpYarnId(fabric.warpYarnId);
      const wy = yarns.find((y) => y.id === fabric.warpYarnId);
      if (wy) setWarpDenier(String(wy.denier ?? ''));
    }

    if (fabric.weftYarnId) {
      setWeftYarnId(fabric.weftYarnId);
      const wfy = yarns.find((y) => y.id === fabric.weftYarnId);
      if (wfy) setWeftDenier(String(wfy.denier ?? ''));
    }
  };

  const handleSelectWarpYarn = (id: string) => {
    setWarpYarnId(id);
    const y = yarns.find((item) => item.id === id);
    if (y) setWarpDenier(String(y.denier ?? ''));
  };

  const handleSelectWeftYarn = (id: string) => {
    setWeftYarnId(id);
    const y = yarns.find((item) => item.id === id);
    if (y) setWeftDenier(String(y.denier ?? ''));
  };

  const handleReset = () => {
    setSelectedFabricId('');
    setWarpYarnId('');
    setWeftYarnId('');
    setWarpShortagePercent('10');
    setWeftWastagePercent('10');
    setWarpDenier('');
    setWeftDenier('');
    setEnds('');
    setPanno('');
    setPick('');
    setLengthMeters('1000');
    setNotes('');
    setValidationError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!selectedFabricId) {
      setValidationError('Please select a Fabric Quality.');
      return;
    }
    if (!warpYarnId) {
      setValidationError('Please select a Warp Yarn.');
      return;
    }
    if (!weftYarnId) {
      setValidationError('Please select a Weft Yarn.');
      return;
    }

    const nWarpDenier = Number(warpDenier);
    const nWeftDenier = Number(weftDenier);
    const nWarpShortage = Number(warpShortagePercent || '0');
    const nWeftWastage = Number(weftWastagePercent || '0');
    const nEnds = Number(ends);
    const nPanno = Number(panno);
    const nPick = Number(pick);
    const nLength = Number(lengthMeters);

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
      setValidationError('Length must be greater than 0 meters.');
      return;
    }
    if (
      !Number.isFinite(nWarpShortage) ||
      nWarpShortage < 0 ||
      !Number.isFinite(nWeftWastage) ||
      nWeftWastage < 0
    ) {
      setValidationError('Shortage / Wastage percentage cannot be negative.');
      return;
    }

    const cleanNote = notes.trim();
    const taggedNotes = cleanNote ? `${YARN_REQ_TAG} ${cleanNote}` : YARN_REQ_TAG;

    setSaving(true);
    try {
      await FabricCostingService.create({
        fabricId: selectedFabricId,
        warpYarnId,
        weftYarnId,
        warpDenier: nWarpDenier,
        weftDenier: nWeftDenier,
        warpRate: 0,
        weftRate: 0,
        warpShortagePercent: nWarpShortage,
        weftWastagePercent: nWeftWastage,
        ends: nEnds,
        panno: nPanno,
        pick: nPick,
        calculationLength: nLength,
        notes: taggedNotes.slice(0, 500),
      });
      toast.success('Required yarn calculation saved');
      void loadSaved();
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to save yarn requirement';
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
    setWarpShortagePercent(String(rec.warpShortagePercent));
    setWeftWastagePercent(String(rec.weftWastagePercent));
    setEnds(String(rec.ends));
    setPanno(String(rec.panno));
    setPick(String(rec.pick));
    setLengthMeters(String(rec.calculationLength));
    const strippedNote = (rec.notes || '').replace(YARN_REQ_TAG, '').trim();
    setNotes(strippedNote);
    setValidationError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast.success(`Loaded ${rec.fabricNameSnapshot} requirement`);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this saved yarn requirement calculation?')) return;
    setDeletingId(id);
    try {
      await FabricCostingService.remove(id);
      toast.success('Record deleted');
      void loadSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to delete record');
    } finally {
      setDeletingId(null);
    }
  };

  const calc = useMemo(
    () =>
      calculateFabricCosting({
        warpDenier: Number(warpDenier) || 0,
        warpRate: 0,
        warpShortagePercent: Number(warpShortagePercent) || 0,
        ends: Number(ends) || 0,
        weftDenier: Number(weftDenier) || 0,
        weftRate: 0,
        weftWastagePercent: Number(weftWastagePercent) || 0,
        panno: Number(panno) || 0,
        pick: Number(pick) || 0,
        calculationLength: Number(lengthMeters) || 0,
      }),
    [
      warpDenier,
      warpShortagePercent,
      ends,
      weftDenier,
      weftWastagePercent,
      panno,
      pick,
      lengthMeters,
    ],
  );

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

  // ── Machine Warp Balance -> Weft Requirement Derived Data ──────────────────
  const fabricById = useMemo(() => new Map(fabrics.map((f) => [f.id, f])), [fabrics]);
  const yarnById = useMemo(() => new Map(yarns.map((y) => [y.id, y])), [yarns]);

  const machineWeftEntries = useMemo(() => {
    const shortagePct = Math.max(0, Number(machineWeftShortage || '0') || 0);
    const multiplier = (100 + shortagePct) / 100;

    return machines
      .filter((m) => m.loadedBeam && Number(m.loadedBeam.remainingLengthMeters) > 0)
      .map((m) => {
        const fab = fabricById.get(m.fabricId);
        const weftYId = fab?.weftYarnId || '';
        const weftYarnObj = weftYId ? yarnById.get(weftYId) : undefined;
        const weftDen = weftYarnObj ? Number(weftYarnObj.denier) : 0;
        const fabPanno = Number(fab?.panno ?? m.fabric?.panno ?? 0);
        const effPick = Number(m.ppi > 0 ? m.ppi : fab?.ppi ?? m.fabric?.ppi ?? 0);
        const warpBalance = Number(m.loadedBeam?.remainingLengthMeters ?? 0);

        const valid = weftDen > 0 && fabPanno > 0 && effPick > 0 && warpBalance > 0;
        const rawWeftKg = valid
          ? (weftDen * fabPanno * effPick * multiplier * warpBalance) / 9_000_000
          : 0;
        const weftKg = Math.round(rawWeftKg * 10000) / 10000;

        return {
          machineId: m.id,
          machineNumber: m.machineNumber,
          beamNumber: m.loadedBeam?.beamNumber || '—',
          warpBalance,
          fabricName: fab?.name || m.fabric?.name || '—',
          weftYarnId: weftYId,
          weftYarnName: weftYarnObj?.name || fab?.weftYarn?.name || '—',
          weftDenier: weftDen,
          panno: fabPanno,
          pick: effPick,
          weftKg,
        };
      });
  }, [machines, fabricById, yarnById, machineWeftShortage]);

  const availableWeftYarns = useMemo(() => {
    const map = new Map<string, { id: string; name: string; denier: number; count: number }>();
    for (const item of machineWeftEntries) {
      if (!item.weftYarnId) continue;
      const existing = map.get(item.weftYarnId);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(item.weftYarnId, {
          id: item.weftYarnId,
          name: item.weftYarnName,
          denier: item.weftDenier,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [machineWeftEntries]);

  useEffect(() => {
    if (
      availableWeftYarns.length > 0 &&
      (!selectedMachineWeftYarnId || !availableWeftYarns.some((y) => y.id === selectedMachineWeftYarnId))
    ) {
      setSelectedMachineWeftYarnId(availableWeftYarns[0]!.id);
    }
  }, [availableWeftYarns, selectedMachineWeftYarnId]);

  const matchingMachines = useMemo(
    () => machineWeftEntries.filter((e) => e.weftYarnId === selectedMachineWeftYarnId),
    [machineWeftEntries, selectedMachineWeftYarnId],
  );

  useEffect(() => {
    setSelectedMachineIds(matchingMachines.map((m) => m.machineId));
  }, [selectedMachineWeftYarnId, machines.length]);

  const selectedMachineTotals = useMemo(() => {
    const selectedSet = new Set(selectedMachineIds);
    const active = matchingMachines.filter((m) => selectedSet.has(m.machineId));
    const totalWarpBalance = active.reduce((s, m) => s + m.warpBalance, 0);
    const totalWeftKg = Math.round(active.reduce((s, m) => s + m.weftKg, 0) * 10000) / 10000;
    return {
      count: active.length,
      totalWarpBalance,
      totalWeftKg,
    };
  }, [matchingMachines, selectedMachineIds]);

  const toggleMachineSelection = (id: string) => {
    setSelectedMachineIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* ── Mode Switcher ──────────────────────────────────────────────────── */}
      <div className={`inline-flex w-full sm:w-auto rounded-xl border p-1 ${
        isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
      }`}>
        <button
          type="button"
          onClick={() => setCalcMode('fabric')}
          className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            calcMode === 'fabric'
              ? isLight
                ? 'bg-[#49372B] text-white shadow-xs'
                : 'bg-emerald-500 text-slate-950'
              : isLight
                ? 'text-[#6B5B52] hover:text-[#30251F]'
                : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Scale className="w-3.5 h-3.5" />
          <span>By Fabric &amp; Length</span>
        </button>
        <button
          type="button"
          onClick={() => setCalcMode('machine-weft')}
          className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            calcMode === 'machine-weft'
              ? isLight
                ? 'bg-[#49372B] text-white shadow-xs'
                : 'bg-emerald-500 text-slate-950'
              : isLight
                ? 'text-[#6B5B52] hover:text-[#30251F]'
                : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Cpu className="w-3.5 h-3.5" />
          <span>Machine Warp Balance → Weft</span>
        </button>
      </div>

      {calcMode === 'machine-weft' ? (
        <div className="space-y-4 sm:space-y-6">
          <div className={`rounded-2xl border p-4 sm:p-6 shadow-xs space-y-4 ${cardBg}`}>
            <div>
              <h2 className={`text-lg sm:text-xl font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                <Cpu className={`w-5 h-5 shrink-0 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
                <span>Weft Requirement from Machine Warp Balance</span>
              </h2>
              <p className={`text-xs sm:text-sm mt-1 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                Select a weft yarn and choose multiple machines running that weft yarn to calculate total weft required for their remaining beam warp balance (with 5% shortage).
              </p>
            </div>

            {loadingMasters ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Loading machines and beams...</span>
              </div>
            ) : availableWeftYarns.length === 0 ? (
              <div className={`p-4 rounded-xl border text-xs ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#6B5B52]' : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}>
                No active machines currently have a loaded beam with remaining warp balance.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Select Weft Yarn</label>
                    <select
                      value={selectedMachineWeftYarnId}
                      onChange={(e) => setSelectedMachineWeftYarnId(e.target.value)}
                      className={inputCls}
                    >
                      {availableWeftYarns.map((y) => (
                        <option key={y.id} value={y.id}>
                          {y.name} ({y.denier}D) — {y.count} machine{y.count > 1 ? 's' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={labelCls}>Weft Shortage (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={machineWeftShortage}
                      onChange={(e) => setMachineWeftShortage(e.target.value)}
                      className={numInputCls}
                    />
                  </div>
                </div>

                {/* Machine Multi-Select List */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`text-xs font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                      Machines using this Weft Yarn ({matchingMachines.length})
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedMachineIds(matchingMachines.map((m) => m.machineId))}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                          isLight
                            ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B] hover:bg-[#F2EFEB]'
                            : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedMachineIds([])}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                          isLight
                            ? 'bg-white border-[#D8CEC3] text-[#6B5B52] hover:bg-[#FAF8F5]'
                            : 'bg-slate-900 border-slate-700 text-slate-400 hover:bg-slate-800'
                        }`}
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {matchingMachines.map((m) => {
                      const checked = selectedMachineIds.includes(m.machineId);
                      return (
                        <button
                          key={m.machineId}
                          type="button"
                          onClick={() => toggleMachineSelection(m.machineId)}
                          className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer space-y-2 ${
                            checked
                              ? isLight
                                ? 'bg-[#FAF8F5] border-[#49372B] ring-1 ring-[#49372B]/20'
                                : 'bg-emerald-500/10 border-emerald-500/50'
                              : isLight
                                ? 'bg-white border-[#E6E0D8] opacity-75 hover:opacity-100'
                                : 'bg-slate-950/60 border-slate-800 opacity-75 hover:opacity-100'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {checked ? (
                                <CheckSquare className={`w-4 h-4 shrink-0 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
                              ) : (
                                <Square className="w-4 h-4 shrink-0 opacity-50" />
                              )}
                              <span className="font-mono text-sm font-bold">{m.machineNumber}</span>
                            </div>
                            <span className={`font-mono text-xs font-bold ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}>
                              {m.weftKg.toFixed(2)} KG
                            </span>
                          </div>

                          <div className={`text-[11px] truncate ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                            {m.fabricName} • Beam: <span className="font-mono font-semibold">{m.beamNumber}</span>
                          </div>

                          <div className={`grid grid-cols-3 gap-1 pt-1.5 border-t text-[11px] font-mono ${
                            isLight ? 'border-[#E6E0D8] text-[#30251F]' : 'border-slate-800 text-slate-300'
                          }`}>
                            <div>
                              <span className="block text-[9px] font-sans opacity-70">Warp Bal.</span>
                              <strong>{m.warpBalance.toLocaleString('en-IN')} m</strong>
                            </div>
                            <div>
                              <span className="block text-[9px] font-sans opacity-70">Panno</span>
                              <strong>{m.panno}</strong>
                            </div>
                            <div>
                              <span className="block text-[9px] font-sans opacity-70">PPI</span>
                              <strong>{m.pick}</strong>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Summary Card */}
          <div
            className={`rounded-2xl border p-5 sm:p-6 shadow-sm ${
              isLight
                ? 'bg-[#49372B] border-[#30251F] text-white'
                : 'bg-slate-900 border-emerald-500/30 text-slate-100'
            }`}
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
              <div>
                <p className="text-[11px] uppercase tracking-wider opacity-80">Selected Machines</p>
                <p className="text-2xl font-bold font-mono mt-1">{selectedMachineTotals.count}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider opacity-80">Total Warp Balance</p>
                <p className="text-2xl font-bold font-mono mt-1">
                  {selectedMachineTotals.totalWarpBalance.toLocaleString('en-IN', { maximumFractionDigits: 2 })} m
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider opacity-80">
                  Total Weft Required ({machineWeftShortage || 0}% Shortage)
                </p>
                <p className={`text-2xl sm:text-3xl font-bold font-mono mt-1 ${isLight ? 'text-[#F5EBE1]' : 'text-emerald-400'}`}>
                  {selectedMachineTotals.totalWeftKg.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 4,
                  })}{' '}
                  KG
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
      {/* ── TOP: Quality & Length Selection ────────────────────────────────── */}
      <div className={`rounded-2xl border p-4 sm:p-6 shadow-xs space-y-4 ${cardBg}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className={`text-lg sm:text-xl font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
              <Scale className={`w-5 h-5 shrink-0 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
              <span>Yarn Requirement Calculator</span>
            </h2>
            <p className={`text-xs sm:text-sm mt-1 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              Select a fabric quality and enter warp length (meters) to calculate required Warp &amp; Weft yarn in KG.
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
            <span>Reset</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-dashed border-[#E6E0D8]/60 dark:border-slate-800">
          <div className="lg:col-span-5">
            <label className={labelCls}>Select Fabric Quality (Fabric Master) *</label>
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

          <div className="lg:col-span-3">
            <label className={labelCls}>Warp / Fabric Length (Meters) *</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              placeholder="e.g. 1000"
              value={lengthMeters}
              onChange={(e) => setLengthMeters(e.target.value)}
              className={numInputCls}
            />
          </div>

          <div className="lg:col-span-4 grid grid-cols-3 gap-2">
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
              <span className="block text-[10px] uppercase tracking-wider opacity-70">Wastage</span>
              <span className="text-xs font-bold font-mono mt-0.5 block">
                {selectedFabric ? `${selectedFabric.wastagePercent}%` : '—'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {loadingMasters ? (
        <div className={`rounded-2xl border p-8 text-center ${cardBg}`}>
          <Loader2 className={`w-6 h-6 animate-spin mx-auto mb-2 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
          <p className="text-xs opacity-75">Loading fabric and yarn masters...</p>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4 sm:space-y-6">
          {validationError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-500 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{validationError}</span>
            </div>
          )}
          {/* ── MIDDLE: Side-by-Side Warp & Weft Requirement Cards ─────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            {/* WARP CARD */}
            <div className={`rounded-2xl border p-4 sm:p-6 shadow-xs space-y-4 ${cardBg}`}>
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E6E0D8]/70 dark:border-slate-800">
                <div className="flex items-start gap-2 min-w-0">
                  <span className={`p-2 rounded-lg shrink-0 ${isLight ? 'bg-[#F7F5F0] text-[#49372B]' : 'bg-slate-800 text-amber-400'}`}>
                    <Layers className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-semibold">Warp Yarn Requirement</h3>
                    <p className={`text-[11px] ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                      Warp yarn quantity for {Number(lengthMeters) || 0} m
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className={`text-[10px] uppercase font-semibold block ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                    Warp KG
                  </span>
                  <span className={`text-sm font-bold font-mono ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}>
                    {calc.warpKg.toFixed(4)} kg
                  </span>
                </div>
              </div>

              <div>
                <label className={labelCls}>Warp Yarn (Yarn Master)</label>
                <select
                  value={warpYarnId}
                  onChange={(e) => handleSelectWarpYarn(e.target.value)}
                  className={inputCls}
                >
                  <option value="">-- Select Warp Yarn --</option>
                  {yarns.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name} — {y.denier}D ({y.yarnType})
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
                  />
                </div>

                <div>
                  <label className={labelCls}>Length (Meters) *</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    placeholder="1000"
                    value={lengthMeters}
                    onChange={(e) => setLengthMeters(e.target.value)}
                    className={numInputCls}
                  />
                </div>
              </div>
            </div>

            {/* WEFT CARD */}
            <div className={`rounded-2xl border p-4 sm:p-6 shadow-xs space-y-4 ${cardBg}`}>
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E6E0D8]/70 dark:border-slate-800">
                <div className="flex items-start gap-2 min-w-0">
                  <span className={`p-2 rounded-lg shrink-0 ${isLight ? 'bg-[#F7F5F0] text-[#49372B]' : 'bg-slate-800 text-cyan-400'}`}>
                    <Shirt className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-semibold">Weft Yarn Requirement</h3>
                    <p className={`text-[11px] ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                      Weft yarn quantity for {Number(lengthMeters) || 0} m
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className={`text-[10px] uppercase font-semibold block ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                    Weft KG
                  </span>
                  <span className={`text-sm font-bold font-mono ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}>
                    {calc.weftKg.toFixed(4)} kg
                  </span>
                </div>
              </div>

              <div>
                <label className={labelCls}>Weft Yarn (Yarn Master)</label>
                <select
                  value={weftYarnId}
                  onChange={(e) => handleSelectWeftYarn(e.target.value)}
                  className={inputCls}
                >
                  <option value="">-- Select Weft Yarn --</option>
                  {yarns.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name} — {y.denier}D ({y.yarnType})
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
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Length (Meters) *</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  placeholder="1000"
                  value={lengthMeters}
                  onChange={(e) => setLengthMeters(e.target.value)}
                  className={numInputCls}
                />
              </div>
            </div>
          </div>

          {/* ── BOTTOM: Required Yarn Quantity Summary ─────────────────────── */}
          <div
            className={`rounded-2xl border-2 p-4 sm:p-6 shadow-sm space-y-4 ${
              isLight
                ? 'bg-white border-[#B08D62] text-[#30251F]'
                : 'bg-slate-900 border-emerald-500/40 text-white'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E6E0D8] dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Calculator className={`w-5 h-5 shrink-0 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
                <h3 className="text-base sm:text-lg font-bold">Required Yarn Quantity</h3>
              </div>
              <span className={`text-xs font-mono ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                For {Number(lengthMeters) || 0} meters
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className={`rounded-xl border p-4 ${isLight ? 'bg-[#F7F5F0] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'}`}>
                <span className="block text-[10px] uppercase font-semibold opacity-75">Required Warp Yarn</span>
                <span className="text-xl font-bold font-mono mt-1 block">{calc.warpKg.toFixed(4)} KG</span>
              </div>

              <div
                className={`rounded-xl border p-4 ${
                  isLight
                    ? 'bg-[#49372B] border-[#49372B] text-white'
                    : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                }`}
              >
                <span className="block text-[10px] uppercase font-semibold opacity-85">Required Weft Yarn</span>
                <span className="text-xl font-bold font-mono mt-1 block">{calc.weftKg.toFixed(4)} KG</span>
              </div>
            </div>

            <div className={`rounded-xl border p-3.5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 text-xs ${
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
                  placeholder="Optional note (e.g., beam batch, order ref)..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={450}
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
                  <span>Save</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* ── SAVED YARN REQUIREMENTS ─────────────────────────────────────────── */}
      <div className={`rounded-2xl border p-4 sm:p-6 shadow-xs space-y-4 ${cardBg}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold">Saved Yarn Requirements</h3>
            <p className={`text-xs ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              Saved warp &amp; weft quantity calculations ({savedRecords.length})
            </p>
          </div>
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
        </div>

        {loadingSaved ? (
          <div className="py-8 text-center">
            <Loader2 className={`w-6 h-6 animate-spin mx-auto mb-2 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
            <p className="text-xs opacity-75">Loading saved records...</p>
          </div>
        ) : savedRecords.length === 0 ? (
          <div className="py-8 text-center text-xs opacity-75">
            No saved yarn requirement calculations yet. Enter details above and click "Save".
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
            {savedRecords.map((rec) => (
              <div
                key={rec.id}
                className={`rounded-xl border p-3.5 sm:p-4 space-y-3 ${
                  isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{rec.fabricNameSnapshot}</div>
                    <div className={`text-[11px] font-mono truncate ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                      {rec.fabricCodeSnapshot} · {formatDateDDMMYY(rec.createdAt)}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold shrink-0 ${
                      isLight ? 'bg-[#49372B] text-white' : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {rec.calculationLength} m
                  </span>
                </div>

                <div className={`grid grid-cols-2 gap-2 pt-2 border-t text-xs ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
                  <div>
                    <span className="text-[10px] opacity-70 block">Required Warp</span>
                    <span className="font-mono font-bold">{rec.warpKg.toFixed(4)} KG</span>
                  </div>
                  <div>
                    <span className="text-[10px] opacity-70 block">Required Weft</span>
                    <span className="font-mono font-bold">{rec.weftKg.toFixed(4)} KG</span>
                  </div>
                  <div>
                    <span className="text-[10px] opacity-70 block">Warp Yarn</span>
                    <span className="truncate block">{rec.warpYarnNameSnapshot} ({rec.warpDenier}D)</span>
                  </div>
                  <div>
                    <span className="text-[10px] opacity-70 block">Weft Yarn</span>
                    <span className="truncate block">{rec.weftYarnNameSnapshot} ({rec.weftDenier}D)</span>
                  </div>
                </div>

                <div className={`pt-2 border-t flex items-center justify-between gap-2 ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
                  <button
                    type="button"
                    onClick={() => handleLoadRecord(rec)}
                    className={`inline-flex items-center gap-1 text-xs font-semibold cursor-pointer ${
                      isLight ? 'text-[#49372B] hover:underline' : 'text-emerald-400 hover:underline'
                    }`}
                  >
                    <span>Load</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      disabled={deletingId === rec.id}
                      onClick={() => void handleDelete(rec.id)}
                      className="p-1.5 rounded-md text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      title="Delete record"
                    >
                      {deletingId === rec.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
};
