import React, { useState } from 'react';
import {
  EfficiencyMode,
  ProductionMachineStatus,
} from '../types/production.types';
import {
  calculateEfficiency,
  calculateTheoreticalProduction,
  getEfficiencyBadgeColor,
} from '../utils/production-calc';
import { Cpu, AlertTriangle, Play, Square, Wrench, Lock, Unlock } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import type { Fabric } from '@/features/fabric/types/fabric.types';
import type { ViewMode } from '@/components/common/ViewModeToggle';

export interface EditableProductionRow {
  machineId: string;
  machineNumber: string;
  machineName?: string;
  fabricId?: string;
  fabricName: string;
  fabricCode?: string;
  assignedFabricId?: string;
  assignedFabricName?: string;
  assignedFabricCode?: string;
  isQualityUnlocked: boolean;
  isPpiUnlocked?: boolean;
  machineStatus: ProductionMachineStatus;
  rpm: number;
  ppi: number;
  shiftDurationHours: number;
  theoreticalProductionMeters: number | null;
  actualProductionMeters: number;
  efficiencyMode: EfficiencyMode;
  efficiencyPercent: number | null;
  notes?: string;
  hasFabric: boolean;
  hasLoadedBeam?: boolean;
  loadedBeamNumber?: string;
  loadedBeamRemainingMeters?: number;
}

interface ProductionTableProps {
  rows: EditableProductionRow[];
  onChangeRow: (index: number, updated: Partial<EditableProductionRow>) => void;
  isReadOnly: boolean;
  fabricOptions: Fabric[];
  viewMode?: ViewMode;
  useBeamInDailyProduction?: boolean;
}

export const ProductionTable: React.FC<ProductionTableProps> = ({
  rows,
  onChangeRow,
  isReadOnly,
  fabricOptions,
  viewMode = 'table',
  useBeamInDailyProduction = false,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';
  const [effAlertInfo, setEffAlertInfo] = useState<{
    machineNumber: string;
    efficiency: number;
    actualMeters: number;
    theoreticalMeters: number | null;
  } | null>(null);

  const handleToggleQualityLock = (index: number) => {
    if (isReadOnly) return;
    const row = rows[index];
    const nextUnlocked = !row.isQualityUnlocked;
    onChangeRow(index, {
      isQualityUnlocked: nextUnlocked,
    });
  };

  const handleTogglePpiLock = (index: number) => {
    if (isReadOnly) return;
    const row = rows[index];
    onChangeRow(index, {
      isPpiUnlocked: !row.isPpiUnlocked,
    });
  };

  const handlePpiChange = (index: number, rawVal: string) => {
    if (isReadOnly) return;
    const row = rows[index];
    const parsed = rawVal === '' ? 0 : parseFloat(rawVal);
    if (Number.isNaN(parsed) || parsed < 0) return;

    const newTheoretical =
      parsed > 0
        ? calculateTheoreticalProduction(row.rpm, parsed, row.shiftDurationHours)
        : null;

    let newEfficiency = row.efficiencyPercent;
    if (row.efficiencyMode === EfficiencyMode.AUTO) {
      newEfficiency = calculateEfficiency(row.actualProductionMeters, newTheoretical);
    }

    onChangeRow(index, {
      ppi: parsed,
      theoreticalProductionMeters: newTheoretical,
      efficiencyPercent: newEfficiency,
    });
  };

  const handleFabricChange = (index: number, selectedFabricId: string) => {
    if (isReadOnly) return;
    const selectedFabric = fabricOptions.find((f) => f.id === selectedFabricId);
    if (!selectedFabric) return;

    const row = rows[index];
    const newPpi = selectedFabric.ppi && selectedFabric.ppi > 0 ? selectedFabric.ppi : row.ppi;
    const newTheoretical = calculateTheoreticalProduction(
      row.rpm,
      newPpi,
      row.shiftDurationHours,
    );

    let newEfficiency = row.efficiencyPercent;
    if (row.efficiencyMode === EfficiencyMode.AUTO) {
      newEfficiency = calculateEfficiency(row.actualProductionMeters, newTheoretical);
    }

    onChangeRow(index, {
      fabricId: selectedFabric.id,
      fabricName: selectedFabric.name,
      fabricCode: selectedFabric.code,
      ppi: newPpi,
      theoreticalProductionMeters: newTheoretical,
      efficiencyPercent: newEfficiency,
      hasFabric: true,
    });
  };

  const handleStatusChange = (index: number, newStatus: ProductionMachineStatus) => {
    if (isReadOnly) return;
    if (newStatus === ProductionMachineStatus.STOPPED) {
      onChangeRow(index, {
        machineStatus: newStatus,
        actualProductionMeters: 0,
        efficiencyPercent: 0,
      });
      return;
    }
    onChangeRow(index, {
      machineStatus: newStatus,
    });
  };

  const handleMetersChange = (index: number, rawVal: string) => {
    const row = rows[index];
    const val = rawVal === '' ? 0 : parseFloat(rawVal);
    const actualMeters = isNaN(val) ? 0 : Math.max(0, val);

    let newEfficiency = row.efficiencyPercent;
    if (row.efficiencyMode === EfficiencyMode.AUTO) {
      newEfficiency = calculateEfficiency(actualMeters, row.theoreticalProductionMeters);
      if (newEfficiency !== null && newEfficiency > 100 && newEfficiency !== row.efficiencyPercent) {
        setEffAlertInfo({
          machineNumber: row.machineNumber,
          efficiency: newEfficiency,
          actualMeters,
          theoreticalMeters: row.theoreticalProductionMeters,
        });
      }
    }

    onChangeRow(index, {
      actualProductionMeters: actualMeters,
      efficiencyPercent: newEfficiency,
    });
  };

  const handleModeToggle = (index: number) => {
    const row = rows[index];
    const newMode =
      row.efficiencyMode === EfficiencyMode.AUTO
        ? EfficiencyMode.MANUAL
        : EfficiencyMode.AUTO;

    let newEfficiency: number | null = row.efficiencyPercent;
    if (newMode === EfficiencyMode.AUTO) {
      newEfficiency = calculateEfficiency(
        row.actualProductionMeters,
        row.theoreticalProductionMeters,
      );
    }

    onChangeRow(index, {
      efficiencyMode: newMode,
      efficiencyPercent: newEfficiency,
    });
  };

  const handleManualEfficiencyChange = (index: number, rawVal: string) => {
    const row = rows[index];
    const val = rawVal === '' ? 0 : parseFloat(rawVal);
    const eff = isNaN(val) ? null : Math.max(0, val);
    if (eff !== null && eff > 100 && eff !== row.efficiencyPercent) {
      setEffAlertInfo({
        machineNumber: row.machineNumber,
        efficiency: eff,
        actualMeters: row.actualProductionMeters,
        theoreticalMeters: row.theoreticalProductionMeters,
      });
    }
    onChangeRow(index, {
      efficiencyPercent: eff,
    });
  };

  const renderEffAlertModal = () =>
    effAlertInfo ? (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
        <div
          role="alertdialog"
          aria-modal="true"
          className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4 ${
            isLight
              ? 'bg-white border-rose-300 text-[#30251F]'
              : 'bg-slate-900 border-rose-500/40 text-slate-100'
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-rose-500/15 text-rose-500 shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-rose-500">
                Efficiency Exceeded 100%
              </h3>
              <p className={`text-xs mt-1 leading-relaxed ${isLight ? 'text-[#5C4B41]' : 'text-slate-300'}`}>
                Machine <strong className="font-mono">{effAlertInfo.machineNumber}</strong> efficiency reached{' '}
                <strong className="font-mono text-rose-500">{effAlertInfo.efficiency.toFixed(1)}%</strong>
                {effAlertInfo.theoreticalMeters !== null
                  ? ` (${effAlertInfo.actualMeters} m entered vs ${effAlertInfo.theoreticalMeters} m target)`
                  : ''}
                .
              </p>
              <p className={`text-xs mt-1.5 font-medium ${isLight ? 'text-[#49372B]' : 'text-slate-200'}`}>
                It is not possible for loom efficiency to cross 100%. Please check and correct the entered meters.
              </p>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setEffAlertInfo(null)}
              className="rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-5 py-2 text-xs font-semibold cursor-pointer"
            >
              OK, I&apos;ll Fix It
            </button>
          </div>
        </div>
      </div>
    ) : null;

  const handleNotesChange = (index: number, rawVal: string) => {
    onChangeRow(index, {
      notes: rawVal,
    });
  };

  if (rows.length === 0) {
    return (
      <div
        className={`flex flex-col items-center justify-center p-12 text-center rounded-xl border ${
          isLight ? 'border-[#E6E0D8] bg-white shadow-sm' : 'bg-slate-900/40 border-slate-800'
        }`}
      >
        <Cpu className={`w-12 h-12 mb-3 ${isLight ? 'text-[#8A786E]' : 'text-slate-600'}`} />
        <h3 className={`text-base font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>No Looms Available</h3>
        <p className={`text-sm mt-1 max-w-md ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
          No active machines found for this factory. Add active looms in Machine Management to record production.
        </p>
      </div>
    );
  }

  if (viewMode === 'card') {
    return (
      <>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {rows.map((row, idx) => {
          const effBadge = getEfficiencyBadgeColor(row.efficiencyPercent);
          return (
            <div
              key={row.machineId}
              className={`rounded-xl border p-4 space-y-3 shadow-sm ${
                isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800 bg-slate-900/60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`font-mono text-sm font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                      {row.machineNumber}
                    </span>
                    {row.machineName && (
                      <span className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                        {row.machineName}
                      </span>
                    )}
                  </div>
                  <p className={`mt-0.5 text-[11px] font-mono ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                    RPM {row.rpm} · PPI {row.ppi} · Theo{' '}
                    {row.theoreticalProductionMeters != null ? row.theoreticalProductionMeters.toFixed(1) : '—'} m
                  </p>
                </div>

                <select
                  value={row.machineStatus}
                  disabled={isReadOnly}
                  onChange={(e) => handleStatusChange(idx, e.target.value as ProductionMachineStatus)}
                  className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                    isLight
                      ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#30251F]'
                      : 'border-slate-700 bg-slate-950 text-slate-200'
                  }`}
                >
                  <option value={ProductionMachineStatus.RUNNING}>Running</option>
                  <option value={ProductionMachineStatus.STOPPED}>Stopped</option>
                  <option value={ProductionMachineStatus.MAINTENANCE}>Maintenance</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-semibold uppercase tracking-wider ${
                    isLight ? 'text-[#6D5B51]' : 'text-slate-400'
                  }`}>
                    Fabric Quality
                  </span>
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => handleToggleQualityLock(idx)}
                      className={`inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer ${
                        row.isQualityUnlocked
                          ? isLight ? 'text-amber-700' : 'text-amber-400'
                          : isLight ? 'text-[#8A786E]' : 'text-slate-500'
                      }`}
                    >
                      {row.isQualityUnlocked ? <Unlock size={12} /> : <Lock size={12} />}
                      <span>{row.isQualityUnlocked ? 'Unlocked' : 'Locked'}</span>
                    </button>
                  )}
                </div>
                {row.isQualityUnlocked && !isReadOnly ? (
                  <select
                    value={row.fabricId || ''}
                    onChange={(e) => handleFabricChange(idx, e.target.value)}
                    className={`w-full rounded-md border px-2.5 py-1.5 text-xs ${
                      isLight
                        ? 'border-[#E6E0D8] bg-white text-[#30251F]'
                        : 'border-slate-700 bg-slate-950 text-slate-200'
                    }`}
                  >
                    <option value="">Select fabric...</option>
                    {fabricOptions.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.code})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className={`rounded-md border px-2.5 py-1.5 text-xs ${
                    isLight ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#30251F]' : 'border-slate-800 bg-slate-950/60 text-slate-300'
                  }`}>
                    {row.fabricName} {row.fabricCode ? `(${row.fabricCode})` : ''}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span className={`text-[11px] font-semibold uppercase tracking-wider ${
                  isLight ? 'text-[#6D5B51]' : 'text-slate-400'
                }`}>
                  PPI
                </span>
                <div className="flex items-center gap-1.5">
                  {row.isPpiUnlocked && !isReadOnly ? (
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={row.ppi || ''}
                      onChange={(e) => handlePpiChange(idx, e.target.value)}
                      className={`w-20 rounded-md border px-2 py-1 text-right font-mono text-xs font-semibold ${
                        isLight
                          ? 'border-[#B08D62] bg-white text-[#30251F]'
                          : 'border-amber-500/50 bg-slate-950 text-amber-300'
                      }`}
                    />
                  ) : (
                    <span className="font-mono font-semibold">{row.ppi}</span>
                  )}
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => handleTogglePpiLock(idx)}
                      title={row.isPpiUnlocked ? 'Lock PPI' : 'Unlock PPI to edit'}
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-medium cursor-pointer ${
                        row.isPpiUnlocked
                          ? isLight
                            ? 'bg-amber-50 text-amber-800 border-amber-300'
                            : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                          : isLight
                            ? 'bg-[#FAF8F5] text-[#6B5B52] border-[#D8CEC3]'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                      }`}
                    >
                      {row.isPpiUnlocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-1 ${
                    isLight ? 'text-[#6D5B51]' : 'text-slate-400'
                  }`}>
                    Actual Meters
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    disabled={
                      isReadOnly ||
                      row.machineStatus === ProductionMachineStatus.STOPPED ||
                      (useBeamInDailyProduction && !row.hasLoadedBeam)
                    }
                    value={row.actualProductionMeters}
                    onChange={(e) => handleMetersChange(idx, e.target.value)}
                    title={
                      row.machineStatus === ProductionMachineStatus.STOPPED
                        ? 'Meter entry is locked while machine is Stopped'
                        : useBeamInDailyProduction && !row.hasLoadedBeam
                          ? 'Load a beam on this machine before entering production'
                          : undefined
                    }
                    className={`w-full rounded-md border px-2.5 py-1.5 text-sm font-mono font-semibold disabled:opacity-50 disabled:cursor-not-allowed ${
                      isLight
                        ? 'border-[#E6E0D8] bg-white text-[#30251F]'
                        : 'border-slate-700 bg-slate-950 text-emerald-300'
                    }`}
                  />
                  {row.machineStatus === ProductionMachineStatus.STOPPED && (
                    <div className="mt-1 text-[10px] font-semibold text-rose-500 flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      <span>Locked (Stopped)</span>
                    </div>
                  )}
                  {useBeamInDailyProduction && (
                    <div className="mt-1 text-[10px] font-medium">
                      {row.hasLoadedBeam ? (
                        <span className={isLight ? 'text-[#92714F]' : 'text-emerald-400'}>
                          Beam {row.loadedBeamNumber} • {Number(row.loadedBeamRemainingMeters ?? 0).toLocaleString('en-IN')}m left
                        </span>
                      ) : (
                        <span className="text-rose-500 font-semibold">No Beam Loaded</span>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-[11px] font-semibold uppercase tracking-wider ${
                      isLight ? 'text-[#6D5B51]' : 'text-slate-400'
                    }`}>
                      Efficiency
                    </span>
                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={() => handleModeToggle(idx)}
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded cursor-pointer ${
                          isLight ? 'bg-[#FAF8F5] text-[#49372B] border border-[#E6E0D8]' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {row.efficiencyMode}
                      </button>
                    )}
                  </div>
                  {row.efficiencyMode === EfficiencyMode.MANUAL && !isReadOnly ? (
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      value={row.efficiencyPercent ?? ''}
                      onChange={(e) => handleManualEfficiencyChange(idx, e.target.value)}
                      className={`w-full rounded-md border px-2.5 py-1.5 text-sm font-mono ${
                        row.efficiencyPercent !== null && row.efficiencyPercent > 100
                          ? 'border-rose-500 bg-rose-500/10 text-rose-500'
                          : isLight
                          ? 'border-[#E6E0D8] bg-white text-[#30251F]'
                          : 'border-slate-700 bg-slate-950 text-slate-100'
                      }`}
                    />
                  ) : (
                    <div
                      className={`rounded-md border px-2.5 py-1.5 text-sm font-mono font-semibold ${
                        row.efficiencyPercent !== null && row.efficiencyPercent > 100
                          ? 'bg-rose-500/10 text-rose-500 border-rose-500'
                          : `${effBadge.bg} ${effBadge.text} ${effBadge.border}`
                      }`}
                    >
                      {row.efficiencyPercent != null ? `${row.efficiencyPercent.toFixed(1)}%` : '—'}
                    </div>
                  )}
                  {row.efficiencyPercent !== null && row.efficiencyPercent > 100 && (
                    <p className="text-[11px] font-medium text-rose-500 mt-1">
                      Efficiency cannot cross 100%
                    </p>
                  )}
                </div>
              </div>

              <div>
                <input
                  type="text"
                  disabled={isReadOnly}
                  value={row.notes || ''}
                  onChange={(e) => handleNotesChange(idx, e.target.value)}
                  placeholder="Optional remarks..."
                  className={`w-full rounded-md border px-2.5 py-1.5 text-xs ${
                    isLight
                      ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#30251F]'
                      : 'border-slate-800 bg-slate-950/60 text-slate-300'
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>
      {renderEffAlertModal()}
      </>
    );
  }

  return (
    <>
    <div
      className={`overflow-x-auto rounded-xl border shadow-sm ${
        isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800 bg-slate-950/40 backdrop-blur-sm'
      }`}
    >
      <table className="w-full text-left text-sm">
        {/* Table Header */}
        <thead
          className={`text-xs uppercase tracking-wider border-b ${
            isLight
              ? 'bg-[#FAF8F5] text-[#92714F] border-[#E6E0D8]'
              : 'bg-slate-900/80 text-slate-400 border-slate-800'
          }`}
        >
          <tr>
            <th className="py-3.5 px-4 font-semibold">Machine</th>
            <th className="py-3.5 px-4 font-semibold">Fabric Quality</th>
            <th className="py-3.5 px-3 font-semibold text-center">Status</th>
            <th className="py-3.5 px-3 font-semibold text-right">RPM</th>
            <th className="py-3.5 px-3 font-semibold text-right">PPI</th>
            <th className="py-3.5 px-3 font-semibold text-center">Mode</th>
            <th className="py-3.5 px-4 font-semibold text-right">Efficiency</th>
            <th className="py-3.5 px-4 font-semibold text-right">Production (Meters)</th>
            <th className="py-3.5 px-4 font-semibold">Notes</th>
          </tr>
        </thead>

        {/* Table Body */}
        <tbody
          className={`divide-y font-medium ${
            isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'
          }`}
        >
          {rows.map((row, index) => {
            const badgeStyle = isLight
              ? row.efficiencyPercent === null
                ? { bg: 'bg-[#FAF8F5]', text: 'text-[#8A786E]', border: 'border-[#D8CEC3]' }
                : row.efficiencyPercent >= 85
                  ? { bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-300' }
                  : row.efficiencyPercent >= 70
                    ? { bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-300' }
                    : { bg: 'bg-rose-50', text: 'text-rose-800', border: 'border-rose-300' }
              : getEfficiencyBadgeColor(row.efficiencyPercent);

            const isMaintenance = row.machineStatus === ProductionMachineStatus.MAINTENANCE;
            const isStopped = row.machineStatus === ProductionMachineStatus.STOPPED;

            return (
              <tr
                key={row.machineId}
                className={`transition-colors group ${
                  isLight ? 'hover:bg-[#FAF8F5]' : 'hover:bg-slate-800/30'
                }`}
              >
                {/* 1. Machine Number */}
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-semibold transition-colors ${
                        isLight
                          ? 'text-[#30251F] group-hover:text-[#49372B]'
                          : 'text-slate-100 group-hover:text-blue-400'
                      }`}
                    >
                      {row.machineNumber}
                    </span>
                    {row.machineName && (
                      <span className={`text-xs truncate max-w-[100px] ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                        {row.machineName}
                      </span>
                    )}
                  </div>
                </td>

                {/* 2. Fabric Quality */}
                <td className="py-3 px-4 min-w-[230px]">
                  <div className="flex flex-col gap-1.5">
                    {/* Quality Display / Selector */}
                    {row.isQualityUnlocked && !isReadOnly ? (
                      <div className="flex items-center gap-1.5">
                        <select
                          value={row.fabricId || ''}
                          onChange={(e) => handleFabricChange(index, e.target.value)}
                          disabled={isReadOnly}
                          className={`w-full text-xs font-semibold rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-1 shadow-sm ${
                            isLight
                              ? 'bg-[#FAF8F5] border border-amber-400 text-[#30251F] focus:border-[#49372B] focus:ring-[#B08D62]'
                              : 'bg-slate-900 border border-amber-500/60 focus:border-amber-400 text-amber-200 focus:ring-amber-400'
                          }`}
                          title="Select fabric quality from Fabric Master"
                        >
                          <option value="" disabled>-- Select Fabric Quality --</option>
                          {fabricOptions.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name} {f.code ? `(${f.code})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div className="flex flex-col">
                        {row.hasFabric ? (
                          <>
                            <span className={`font-medium truncate max-w-[200px] ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                              {row.fabricName}
                            </span>
                            {row.fabricCode && (
                              <span className={`text-[11px] font-mono ${isLight ? 'text-[#92714F]' : 'text-teal-400/80'}`}>
                                {row.fabricCode}
                              </span>
                            )}
                          </>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded border w-fit ${
                              isLight
                                ? 'bg-amber-50 text-amber-800 border-amber-300'
                                : 'text-amber-400/90 bg-amber-500/10 border-amber-500/20'
                            }`}
                          >
                            <AlertTriangle className="w-3 h-3" />
                            Unassigned
                          </span>
                        )}
                      </div>
                    )}

                    {/* Lock / Unlock Control & Status Indicators */}
                    <div className="flex items-center gap-2">
                      {!isReadOnly ? (
                        <button
                          type="button"
                          onClick={() => handleToggleQualityLock(index)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold transition-all border shadow-xs ${
                            row.isQualityUnlocked
                              ? isLight
                                ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                                : 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                              : isLight
                                ? 'bg-[#FAF8F5] text-[#49372B] border-[#D8CEC3] hover:bg-[#F5EBE1]'
                                : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:text-slate-100 hover:bg-slate-700'
                          }`}
                          title={
                            row.isQualityUnlocked
                              ? 'Lock Quality (preserves selected quality)'
                              : 'Unlock Quality to select another fabric from Fabric Master'
                          }
                        >
                          {row.isQualityUnlocked ? (
                            <>
                              <Unlock className={`w-3 h-3 ${isLight ? 'text-amber-700' : 'text-amber-400'}`} />
                              <span>Unlocked</span>
                            </>
                          ) : (
                            <>
                              <Lock className={`w-3 h-3 ${isLight ? 'text-[#49372B]' : 'text-slate-400'}`} />
                              <span>Locked</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border ${
                            row.isQualityUnlocked
                              ? isLight
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-amber-500/10 text-amber-400/80 border-amber-500/20'
                              : isLight
                                ? 'bg-[#FAF8F5] text-[#8A786E] border-[#D8CEC3]'
                                : 'bg-slate-800/60 text-slate-500 border-slate-800'
                          }`}
                          title="Quality lock state (sheet is completed or read-only)"
                        >
                          {row.isQualityUnlocked ? (
                            <>
                              <Unlock className="w-3 h-3" />
                              <span>Unlocked</span>
                            </>
                          ) : (
                            <>
                              <Lock className="w-3 h-3" />
                              <span>Locked</span>
                            </>
                          )}
                        </span>
                      )}

                      {/* Visual indicator when quality was manually changed from machine assigned default */}
                      {row.assignedFabricId && row.fabricId && row.assignedFabricId !== row.fabricId && (
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                            isLight
                              ? 'bg-amber-50 text-amber-800 border-amber-300'
                              : 'text-amber-400 bg-amber-500/10 border-amber-500/20'
                          }`}
                          title={`Machine default: ${row.assignedFabricName || 'Assigned Fabric'}`}
                        >
                          Custom Quality
                        </span>
                      )}
                    </div>
                  </div>
                </td>

                {/* 3. Machine Status */}
                <td className="py-3 px-3 text-center min-w-[130px]">
                  {isReadOnly ? (
                    <>
                      {row.machineStatus === ProductionMachineStatus.RUNNING && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${
                            isLight
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                          }`}
                        >
                          <Play className="w-2.5 h-2.5 fill-current" />
                          Running
                        </span>
                      )}
                      {isStopped && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${
                            isLight
                              ? 'bg-rose-50 text-rose-800 border-rose-300'
                              : 'bg-red-500/10 text-red-400 border-red-500/20'
                          }`}
                        >
                          <Square className="w-2.5 h-2.5 fill-current" />
                          Stopped
                        </span>
                      )}
                      {isMaintenance && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${
                            isLight
                              ? 'bg-amber-50 text-amber-800 border-amber-300'
                              : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                          }`}
                        >
                          <Wrench className="w-2.5 h-2.5" />
                          Maint.
                        </span>
                      )}
                    </>
                  ) : (
                    <select
                      value={row.machineStatus}
                      onChange={(e) => handleStatusChange(index, e.target.value as ProductionMachineStatus)}
                      className={`text-xs font-bold rounded-lg px-2.5 py-1 border transition-all cursor-pointer focus:outline-none focus:ring-1 shadow-xs ${
                        row.machineStatus === ProductionMachineStatus.RUNNING
                          ? isLight
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 focus:ring-emerald-400'
                            : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25 focus:ring-emerald-400'
                          : isStopped
                            ? isLight
                              ? 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100 focus:ring-rose-400'
                              : 'bg-red-500/15 text-red-300 border-red-500/30 hover:bg-red-500/25 focus:ring-red-400'
                            : isLight
                              ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100 focus:ring-amber-400'
                              : 'bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25 focus:ring-amber-400'
                      }`}
                      title="Change machine operational status"
                    >
                      <option value={ProductionMachineStatus.RUNNING} className={isLight ? 'bg-white text-emerald-800' : 'bg-slate-900 text-emerald-400'}>
                        ▶ Running
                      </option>
                      <option value={ProductionMachineStatus.STOPPED} className={isLight ? 'bg-white text-rose-800' : 'bg-slate-900 text-red-400'}>
                        ■ Stopped
                      </option>
                      <option value={ProductionMachineStatus.MAINTENANCE} className={isLight ? 'bg-white text-amber-800' : 'bg-slate-900 text-amber-400'}>
                        🔧 Maintenance
                      </option>
                    </select>
                  )}
                </td>

                {/* 4. RPM */}
                <td className={`py-3 px-3 text-right font-mono ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                  {row.rpm}
                </td>

                {/* 5. PPI */}
                <td className={`py-3 px-3 text-right font-mono ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                  <div className="inline-flex items-center justify-end gap-1.5">
                    {row.isPpiUnlocked && !isReadOnly ? (
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        value={row.ppi || ''}
                        onChange={(e) => handlePpiChange(index, e.target.value)}
                        className={`w-16 px-2 py-1 rounded-md border text-right font-mono text-xs font-bold focus:outline-none ${
                          isLight
                            ? 'bg-white border-[#B08D62] text-[#30251F]'
                            : 'bg-slate-950 border-amber-500/50 text-amber-300'
                        }`}
                      />
                    ) : (
                      <span>{row.ppi}</span>
                    )}
                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={() => handleTogglePpiLock(index)}
                        title={row.isPpiUnlocked ? 'Lock PPI' : 'Unlock PPI to edit'}
                        className={`p-1 rounded border transition-colors cursor-pointer ${
                          row.isPpiUnlocked
                            ? isLight
                              ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                              : 'bg-amber-500/20 text-amber-300 border-amber-500/30 hover:bg-amber-500/30'
                            : isLight
                              ? 'bg-[#FAF8F5] text-[#6B5B52] border-[#D8CEC3] hover:bg-[#F5EBE1]'
                              : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
                        }`}
                      >
                        {row.isPpiUnlocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                      </button>
                    )}
                  </div>
                </td>

                {/* 6. Mode (Auto / Manual toggle) */}
                <td className="py-3 px-3 text-center">
                  {isReadOnly ? (
                    <span className={`text-xs font-mono ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                      {row.efficiencyMode}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleModeToggle(index)}
                      className={`text-xs px-2.5 py-1 rounded-md font-semibold transition-all border ${
                        row.efficiencyMode === EfficiencyMode.AUTO
                          ? isLight
                            ? 'bg-[#FAF8F5] text-[#49372B] border-[#D8CEC3] hover:bg-[#F5EBE1]'
                            : 'bg-blue-500/15 text-blue-400 border-blue-500/30 hover:bg-blue-500/25'
                          : isLight
                            ? 'bg-[#FAF8F5] text-[#92714F] border-[#D8CEC3] hover:bg-[#F5EBE1]'
                            : 'bg-purple-500/15 text-purple-400 border-purple-500/30 hover:bg-purple-500/25'
                      }`}
                      title={`Switch to ${row.efficiencyMode === EfficiencyMode.AUTO ? 'Manual' : 'Automatic'} efficiency`}
                    >
                      {row.efficiencyMode}
                    </button>
                  )}
                </td>

                {/* 7. Efficiency % */}
                <td className="py-3 px-4 text-right">
                  {row.efficiencyMode === EfficiencyMode.AUTO || isReadOnly ? (
                    <div className="flex flex-col items-end">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-md font-mono text-xs font-bold border ${
                          row.efficiencyPercent !== null && row.efficiencyPercent > 100
                            ? 'bg-rose-500/10 text-rose-500 border-rose-500'
                            : `${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`
                        }`}
                      >
                        {row.efficiencyPercent !== null
                          ? `${row.efficiencyPercent.toFixed(1)}%`
                          : '—'}
                      </span>
                      {row.efficiencyPercent !== null && row.efficiencyPercent > 100 ? (
                        <span className="text-[10px] font-semibold text-rose-500 mt-0.5">
                          Cannot cross 100%
                        </span>
                      ) : (
                        row.theoreticalProductionMeters !== null && (
                          <span className={`text-[10px] font-mono mt-0.5 ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                            tgt: {row.theoreticalProductionMeters}m
                          </span>
                        )
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col items-end">
                      <div className="flex items-center justify-end gap-1">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.1"
                          disabled={isReadOnly}
                          value={row.efficiencyPercent !== null ? row.efficiencyPercent : ''}
                          onChange={(e) => handleManualEfficiencyChange(index, e.target.value)}
                          placeholder="%"
                          className={`w-20 px-2 py-1 text-right font-mono text-xs rounded focus:outline-none focus:ring-1 ${
                            row.efficiencyPercent !== null && row.efficiencyPercent > 100
                              ? 'bg-rose-500/10 border border-rose-500 text-rose-500 focus:border-rose-500'
                              : isLight
                              ? 'bg-[#FAF8F5] border border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                              : 'bg-slate-900 border border-purple-500/40 text-purple-300 focus:border-purple-400 focus:ring-purple-400'
                          }`}
                        />
                        <span className={`text-xs font-bold ${isLight ? 'text-[#49372B]' : 'text-purple-400'}`}>%</span>
                      </div>
                      {row.efficiencyPercent !== null && row.efficiencyPercent > 100 && (
                        <span className="text-[10px] font-semibold text-rose-500 mt-0.5">
                          Cannot cross 100%
                        </span>
                      )}
                    </div>
                  )}
                </td>

                {/* 8. Production Meters */}
                <td className="py-3 px-4 text-right">
                  <div className="flex flex-col items-end">
                    <div className="flex items-center justify-end gap-1.5">
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        disabled={
                          isReadOnly ||
                          isStopped ||
                          (useBeamInDailyProduction && !row.hasLoadedBeam)
                        }
                        value={row.actualProductionMeters === 0 ? '' : row.actualProductionMeters}
                        onChange={(e) => handleMetersChange(index, e.target.value)}
                        placeholder="0.0"
                        title={
                          isStopped
                            ? 'Meter entry is locked while machine is Stopped'
                            : useBeamInDailyProduction && !row.hasLoadedBeam
                              ? 'Load a beam on this machine before entering production'
                              : undefined
                        }
                        className={`w-24 px-3 py-1.5 rounded-lg text-right font-mono text-sm font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 ${
                          isLight
                            ? 'bg-[#FAF8F5] border border-[#D8CEC3] hover:border-[#B08D62] focus:border-[#49372B] text-[#30251F] focus:ring-[#B08D62]/20'
                            : 'bg-slate-900 border border-slate-700 hover:border-slate-600 focus:border-blue-500 text-slate-100 focus:ring-blue-500/20'
                        }`}
                      />
                      <span className={`text-xs font-semibold ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>m</span>
                    </div>
                    {isStopped && (
                      <div className="mt-1 text-[10px] font-semibold text-rose-500 flex items-center gap-1 whitespace-nowrap">
                        <Lock className="w-3 h-3" />
                        <span>Locked (Stopped)</span>
                      </div>
                    )}
                    {useBeamInDailyProduction && (
                      <div className="mt-1 text-[10px] font-medium whitespace-nowrap">
                        {row.hasLoadedBeam ? (
                          <span className={isLight ? 'text-[#92714F]' : 'text-emerald-400'}>
                            {row.loadedBeamNumber} ({Number(row.loadedBeamRemainingMeters ?? 0).toLocaleString('en-IN')}m)
                          </span>
                        ) : (
                          <span className="text-rose-500 font-semibold">No Beam Loaded</span>
                        )}
                      </div>
                    )}
                  </div>
                </td>

                {/* 9. Notes */}
                <td className="py-3 px-4">
                  <input
                    type="text"
                    disabled={isReadOnly}
                    value={row.notes || ''}
                    onChange={(e) => handleNotesChange(index, e.target.value)}
                    placeholder="Optional notes..."
                    maxLength={100}
                    className={`w-full min-w-[120px] max-w-[200px] px-2.5 py-1 rounded text-xs disabled:opacity-60 focus:outline-none focus:ring-1 ${
                      isLight
                        ? 'bg-[#FAF8F5] border border-[#D8CEC3] hover:border-[#B08D62] focus:border-[#49372B] text-[#30251F] placeholder-[#8A786E] focus:ring-[#B08D62]/20'
                        : 'bg-slate-900/60 border border-slate-800 hover:border-slate-700 focus:border-blue-500/60 text-slate-300 placeholder-slate-600 focus:ring-blue-500/20'
                    }`}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
    {renderEffAlertModal()}
    </>
  );
};
