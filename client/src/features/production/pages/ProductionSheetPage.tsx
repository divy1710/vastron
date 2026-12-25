import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FileText,
  FileSpreadsheet,
  Save,
  CheckCircle2,
  Lock,
  Unlock,
  Sun,
  Moon,
  AlertCircle,
  Loader2,
  Calendar,
  Languages,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { UserRole } from '@/features/auth/types/auth.types';
import {
  ShiftType,
  ProductionSheetStatus,
  EfficiencyMode,
  ProductionMachineStatus,
} from '../types/production.types';
import type {
  ProductionSheet,
  SaveProductionSheetInput,
} from '../types/production.types';
import { ProductionService } from '../services/production.service';
import { FabricService } from '@/features/fabric/services/fabric.service';
import { settingsService } from '@/features/settings/services/settings.service';
import type { Fabric } from '@/features/fabric/types/fabric.types';
import { ProductionTable } from '../components/ProductionTable';
import type { EditableProductionRow } from '../components/ProductionTable';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';
import {
  calculateTheoreticalProduction,
  formatFriendlyDate,
  getShiftTimingText,
} from '../utils/production-calc';
import { exportProductionSheetPdf } from '../utils/export-pdf';
import { exportProductionSheetExcel } from '../utils/export-excel';
import { GlobalFooter } from '@/components/common/GlobalFooter';
import { BRAND } from '@/config/branding';

export const ProductionSheetPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const { t, language } = useLanguage();
  const isLight = actualTheme === 'light';
  const { user } = useAuth();

  // ── Date & Shift Selection ──────────────────────────────────────────────────
  const todayStr = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedShift, setSelectedShift] = useState<ShiftType>(ShiftType.DAY);

  // ── Sheet State ─────────────────────────────────────────────────────────────
  const [currentSheet, setCurrentSheet] = useState<ProductionSheet | null>(null);
  const [rows, setRows] = useState<EditableProductionRow[]>([]);
  const [fabricOptions, setFabricOptions] = useState<Fabric[]>([]);
  const [notes, setNotes] = useState<string>('');
  const [isDirty, setIsDirty] = useState<boolean>(false);

  // ── UI / Loading States ─────────────────────────────────────────────────────
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [completing, setCompleting] = useState<boolean>(false);
  const [reopening, setReopening] = useState<boolean>(false);
  const [resetting, setResetting] = useState<boolean>(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState<boolean>(false);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const [exportLanguage, setExportLanguage] = useState<'en' | 'gu'>(language === 'gu' ? 'gu' : 'en');
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [useBeamInDailyProduction, setUseBeamInDailyProduction] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (language === 'gu') {
      setExportLanguage('gu');
    } else {
      setExportLanguage('en');
    }
  }, [language]);

  // ── Permissions ─────────────────────────────────────────────────────────────
  const canEdit = Boolean(
    user &&
      [
        UserRole.SUPER_ADMIN,
        UserRole.FACTORY_ADMIN,
        UserRole.MANAGER,
        UserRole.OPERATOR,
      ].includes(user.role as UserRole),
  );

  const canReopen = Boolean(
    user &&
      [UserRole.SUPER_ADMIN, UserRole.FACTORY_ADMIN, UserRole.MANAGER].includes(
        user.role as UserRole,
      ),
  );

  const isCompleted = currentSheet?.status === ProductionSheetStatus.COMPLETED;
  const isReadOnly = !canEdit || isCompleted;


  // ── Load Sheet or Initialize Machines ───────────────────────────────────────
  const loadSheetData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setIsDirty(false);

    try {
      // 1. Fetch fabrics, machines, sheet, shift beams, and production preferences in parallel
      const [fabrics, machines, existing, shiftBeams, prefs] = await Promise.all([
        FabricService.getActiveFabrics(),
        ProductionService.getActiveMachines(),
        ProductionService.getByDate(selectedDate, selectedShift),
        ProductionService.getShiftBeams(selectedDate, selectedShift).catch(() => ({} as Record<string, any>)),
        settingsService.getProductionPreferences().catch(() => null),
      ]);

      setUseBeamInDailyProduction(Boolean(prefs?.useBeamInDailyProduction));
      setFabricOptions(fabrics);
      const machineMap = new Map(machines.map((m) => [m.id, m]));

      if (existing) {
        setCurrentSheet(existing);
        setNotes(existing.notes || '');

        // Map existing entries to editable rows
        const mappedRows: EditableProductionRow[] = existing.entries.map((e) => {
          const m = machineMap.get(e.machineId);
          const sb = shiftBeams[e.machineId];
          const assignedFabricId = m?.fabric?.id;
          const assignedFabricName = m?.fabric ? m.fabric.name : undefined;
          const assignedFabricCode = m?.fabric?.code;

          return {
            machineId: e.machineId,
            machineNumber: e.machineNumberSnapshot,
            machineName: e.machineNameSnapshot,
            fabricId: e.fabricId,
            fabricName: e.fabricNameSnapshot,
            fabricCode: e.fabricCodeSnapshot,
            assignedFabricId,
            assignedFabricName,
            assignedFabricCode,
            isQualityUnlocked: Boolean(e.isQualityUnlocked),
            machineStatus: e.machineStatusSnapshot,
            rpm: e.rpmSnapshot,
            ppi: e.ppiSnapshot,
            shiftDurationHours: e.shiftDurationHours,
            theoreticalProductionMeters: e.theoreticalProductionMeters,
            actualProductionMeters: e.actualProductionMeters,
            efficiencyMode: e.efficiencyMode,
            efficiencyPercent: e.efficiencyPercent,
            notes: e.notes,
            hasFabric: Boolean(e.fabricNameSnapshot && e.fabricNameSnapshot !== 'NOT_ASSIGNED'),
            hasLoadedBeam: Boolean(sb),
            loadedBeamNumber: sb?.beamNumber,
            loadedBeamRemainingMeters: sb?.remainingLengthMeters,
          };
        });

        setRows(mappedRows);
      } else {
        // No existing sheet: Fetch active machines from factory
        setCurrentSheet(null);
        setNotes('');

        const durationHours = selectedShift === ShiftType.DAY ? 11 : 13;

        const defaultRows: EditableProductionRow[] = machines.map((m) => {
          const sb = shiftBeams[m.id];
          const effectiveFabricId = sb?.fabricId || m.fabric?.id;
          const effectiveFabricName = sb?.fabricName || (m.fabric ? m.fabric.name : 'NOT_ASSIGNED');
          const effectiveFabricCode = sb?.fabricCode || m.fabric?.code;
          const ppiToUse =
            sb?.ppi && sb.ppi > 0
              ? sb.ppi
              : m.fabric?.ppi && m.fabric.ppi > 0
                ? m.fabric.ppi
                : m.ppi;
          const theoretical = calculateTheoreticalProduction(m.rpm, ppiToUse, durationHours);
          const hasFabric = Boolean(effectiveFabricId);

          return {
            machineId: m.id,
            machineNumber: m.machineNumber,
            machineName: m.name,
            fabricId: effectiveFabricId,
            fabricName: effectiveFabricName,
            fabricCode: effectiveFabricCode,
            assignedFabricId: effectiveFabricId,
            assignedFabricName: effectiveFabricName,
            assignedFabricCode: effectiveFabricCode,
            isQualityUnlocked: false,
            machineStatus: m.status,
            rpm: m.rpm,
            ppi: ppiToUse,
            shiftDurationHours: durationHours,
            theoreticalProductionMeters: theoretical,
            actualProductionMeters: 0,
            efficiencyMode: EfficiencyMode.AUTO,
            efficiencyPercent: 0,
            notes: '',
            hasFabric,
            hasLoadedBeam: Boolean(sb),
            loadedBeamNumber: sb?.beamNumber,
            loadedBeamRemainingMeters: sb?.remainingLengthMeters,
          };
        });

        setRows(defaultRows);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load production data';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, selectedShift]);

  useEffect(() => {
    void loadSheetData();
  }, [loadSheetData]);

  // ── Warn Unsaved Changes ────────────────────────────────────────────────────
  const handleDateChange = (newDate: string) => {
    if (isDirty) {
      if (!window.confirm('You have unsaved production changes. Discard and switch date?')) {
        return;
      }
    }
    setSelectedDate(newDate);
  };

  const handleShiftChange = (newShift: ShiftType) => {
    if (newShift === selectedShift) return;
    if (isDirty) {
      if (!window.confirm('You have unsaved production changes. Discard and switch shift?')) {
        return;
      }
    }
    setSelectedShift(newShift);
  };

  // ── Row Modification Handler ────────────────────────────────────────────────
  const handleRowChange = (index: number, updated: Partial<EditableProductionRow>) => {
    setRows((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], ...updated };
      return copy;
    });
    setIsDirty(true);
  };

  // ── Calculated Real-Time Totals ─────────────────────────────────────────────
  const liveTotals = useMemo(() => {
    let totalMeters = 0;
    let running = 0;
    let stopped = 0;
    let maintenance = 0;
    const validEfficiencies: number[] = [];

    for (const r of rows) {
      totalMeters += Number(r.actualProductionMeters) || 0;
      if (r.machineStatus === ProductionMachineStatus.RUNNING) running++;
      else if (r.machineStatus === ProductionMachineStatus.STOPPED) stopped++;
      else if (r.machineStatus === ProductionMachineStatus.MAINTENANCE) maintenance++;

      if (typeof r.efficiencyPercent === 'number' && isFinite(r.efficiencyPercent)) {
        validEfficiencies.push(r.efficiencyPercent);
      }
    }

    const avgEff =
      validEfficiencies.length > 0
        ? Number((validEfficiencies.reduce((a, b) => a + b, 0) / validEfficiencies.length).toFixed(2))
        : null;

    return {
      totalMeters: Number(totalMeters.toFixed(1)),
      running,
      stopped,
      maintenance,
      avgEff,
    };
  }, [rows]);

  // ── Save Sheet (Draft or Completed) ─────────────────────────────────────────
  const handleSave = async (statusToSet: ProductionSheetStatus = ProductionSheetStatus.DRAFT) => {
    if (rows.length === 0) {
      toast.error('No machines available to save in production sheet.');
      return;
    }

    const over100Machines = rows
      .filter((r) => typeof r.efficiencyPercent === 'number' && r.efficiencyPercent > 100)
      .map((r) => r.machineNumber);
    if (over100Machines.length > 0) {
      toast.error(
        `Efficiency cannot cross 100% on machine(s): ${over100Machines.join(', ')}`,
      );
      return;
    }

    if (useBeamInDailyProduction) {
      const existingMetersMap = new Map(
        (currentSheet?.entries ?? []).map((e) => [e.machineId, e.actualProductionMeters]),
      );
      const missingBeamMachines = rows
        .filter((r) => {
          if (r.actualProductionMeters <= 0 || r.hasLoadedBeam) return false;
          const prevMeters = existingMetersMap.get(r.machineId);
          return prevMeters === undefined || Math.abs(r.actualProductionMeters - prevMeters) >= 0.01;
        })
        .map((r) => r.machineNumber);

      if (missingBeamMachines.length > 0) {
        toast.error(
          `Cannot enter production for machine(s) without a loaded beam: ${missingBeamMachines.join(', ')}`,
        );
        return;
      }
    }

    if (statusToSet === ProductionSheetStatus.COMPLETED) {
      setCompleting(true);
    } else {
      setSaving(true);
    }

    try {
      const payload: SaveProductionSheetInput = {
        productionDate: selectedDate,
        shift: selectedShift,
        status: statusToSet,
        notes: notes.trim() || undefined,
        entries: rows.map((r) => ({
          machineId: r.machineId,
          fabricId: r.fabricId,
          isQualityUnlocked: r.isQualityUnlocked,
          ppi: r.ppi > 0 ? r.ppi : undefined,
          machineStatus: r.machineStatus,
          actualProductionMeters: r.actualProductionMeters,
          efficiencyMode: r.efficiencyMode,
          efficiencyPercent: r.efficiencyPercent,
          notes: r.notes?.trim() || undefined,
        })),
      };

      const saved = await ProductionService.saveSheet(payload);
      setCurrentSheet(saved);
      setIsDirty(false);
      if (useBeamInDailyProduction) {
        void loadSheetData();
      }

      if (statusToSet === ProductionSheetStatus.COMPLETED) {
        toast.success('Production sheet successfully completed and locked!');
      } else {
        toast.success('Production sheet draft saved successfully.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save production sheet';
      toast.error(msg);
    } finally {
      setSaving(false);
      setCompleting(false);
    }
  };

  // ── Reopen Sheet ────────────────────────────────────────────────────────────
  const handleReopen = async () => {
    if (!currentSheet) return;
    if (!window.confirm('Are you sure you want to reopen this completed production sheet for editing?')) {
      return;
    }

    setReopening(true);
    try {
      const reopened = await ProductionService.reopenSheet(currentSheet.id);
      setCurrentSheet(reopened);
      toast.success('Production sheet reopened for editing.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to reopen production sheet';
      toast.error(msg);
    } finally {
      setReopening(false);
    }
  };

  // ── Reset Sheet for Selected Date & Shift ───────────────────────────────────
  const handleConfirmResetSheet = async () => {
    setResetting(true);
    try {
      if (currentSheet) {
        await ProductionService.deleteSheet(currentSheet.id);
      }
      setConfirmResetOpen(false);
      await loadSheetData();
      toast.success(`Production sheet reset for ${selectedDate} (${selectedShift}).`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to reset production sheet';
      toast.error(msg);
    } finally {
      setResetting(false);
    }
  };

  // ── PDF Export ──────────────────────────────────────────────────────────────
  const handleExportPdf = async () => {
    if (!currentSheet && isDirty) {
      toast.warning('Please save the production sheet before exporting.');
      return;
    }

    const currentNotes = currentSheet?.notes || notes.trim() || undefined;

    // Build representation from current or live sheet
    const sheetToExport: ProductionSheet = currentSheet
      ? { ...currentSheet, notes: currentNotes }
      : {
          id: 'preview',
          factoryId: user?.factoryId || '',
          productionDate: selectedDate,
          shift: selectedShift,
          shiftStart: new Date().toISOString(),
          shiftEnd: new Date().toISOString(),
          shiftDurationHours: selectedShift === ShiftType.DAY ? 11 : 13,
          entries: rows.map((r, i) => ({
            id: `row-${i}`,
            machineId: r.machineId,
            machineNumberSnapshot: r.machineNumber,
            machineNameSnapshot: r.machineName,
            fabricId: r.fabricId,
            fabricNameSnapshot: r.fabricName,
            fabricCodeSnapshot: r.fabricCode,
            shift: selectedShift,
            productionDate: selectedDate,
            actualProductionMeters: r.actualProductionMeters,
            efficiencyMode: r.efficiencyMode,
            efficiencyPercent: r.efficiencyPercent,
            rpmSnapshot: r.rpm,
            ppiSnapshot: r.ppi,
            shiftDurationHours: r.shiftDurationHours,
            theoreticalProductionMeters: r.theoreticalProductionMeters,
            machineStatusSnapshot: r.machineStatus,
            notes: r.notes,
          })),
          totalProductionMeters: liveTotals.totalMeters,
          runningMachineCount: liveTotals.running,
          stoppedMachineCount: liveTotals.stopped,
          maintenanceMachineCount: liveTotals.maintenance,
          averageEfficiency: liveTotals.avgEff,
          notes: currentNotes,
          status: ProductionSheetStatus.DRAFT,
          createdBy: user?.id || '',
          updatedBy: user?.id || '',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

    setExportingPdf(true);
    try {
      await exportProductionSheetPdf({
        sheet: sheetToExport,
        factoryName: user?.factoryName || 'Shree Brahmanikrupa Textile',
        factoryLogo: user?.factoryLogo,
        language: exportLanguage,
      });
      toast.success(
        exportLanguage === 'gu'
          ? 'ગુજરાતી PDF રિપોર્ટ સફળતાપૂર્વક એક્સપોર્ટ થયો.'
          : 'PDF report exported successfully.',
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to export PDF';
      toast.error(msg);
    } finally {
      setExportingPdf(false);
    }
  };

  // ── Excel Export ────────────────────────────────────────────────────────────
  const handleExportExcel = () => {
    const currentNotes = currentSheet?.notes || notes.trim() || undefined;

    const sheetToExport: ProductionSheet = currentSheet
      ? { ...currentSheet, notes: currentNotes }
      : {
          id: 'preview',
          factoryId: user?.factoryId || '',
          productionDate: selectedDate,
          shift: selectedShift,
          shiftStart: new Date().toISOString(),
          shiftEnd: new Date().toISOString(),
          shiftDurationHours: selectedShift === ShiftType.DAY ? 11 : 13,
          entries: rows.map((r, i) => ({
            id: `row-${i}`,
            machineId: r.machineId,
            machineNumberSnapshot: r.machineNumber,
            machineNameSnapshot: r.machineName,
            fabricId: r.fabricId,
            fabricNameSnapshot: r.fabricName,
            fabricCodeSnapshot: r.fabricCode,
            shift: selectedShift,
            productionDate: selectedDate,
            actualProductionMeters: r.actualProductionMeters,
            efficiencyMode: r.efficiencyMode,
            efficiencyPercent: r.efficiencyPercent,
            rpmSnapshot: r.rpm,
            ppiSnapshot: r.ppi,
            shiftDurationHours: r.shiftDurationHours,
            theoreticalProductionMeters: r.theoreticalProductionMeters,
            machineStatusSnapshot: r.machineStatus,
            notes: r.notes,
          })),
          totalProductionMeters: liveTotals.totalMeters,
          runningMachineCount: liveTotals.running,
          stoppedMachineCount: liveTotals.stopped,
          maintenanceMachineCount: liveTotals.maintenance,
          averageEfficiency: liveTotals.avgEff,
          notes: currentNotes,
          status: ProductionSheetStatus.DRAFT,
          createdBy: user?.id || '',
          updatedBy: user?.id || '',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

    try {
      exportProductionSheetExcel({
        sheet: sheetToExport,
        factoryName: user?.factoryName || 'Shree Brahmanikrupa Textile',
        language: exportLanguage,
      });
      toast.success(
        exportLanguage === 'gu'
          ? 'ગુજરાતી Excel સ્પ્રેડશીટ સફળતાપૂર્વક એક્સપોર્ટ થઈ.'
          : 'Excel spreadsheet exported successfully.',
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to export Excel';
      toast.error(msg);
    }
  };

  const FONT_SANS = "'Inter', var(--font-body, ui-sans-serif), system-ui, sans-serif";
  const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";
  const FOCUS =
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

  return (
    <div
      className={`flex flex-1 flex-col min-w-0 ${
        isLight ? 'bg-[#F7F5F0] text-[#30251F]' : 'text-slate-100'
      }`}
      style={{ fontFamily: FONT_SANS }}
    >
      {/* ── Main Container ─────────────────────────────────────────────────── */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        {/* ── Header Toolbar ───────────────────────────────────────────────── */}
        <div
          className={`rounded-lg border p-5 ${
            isLight ? 'border-[#E6E0D8] bg-white shadow-sm' : 'border-slate-800 bg-slate-900/50 backdrop-blur'
          }`}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Title & Status */}
            <div>
              <p
                className={`mb-1 text-xs font-medium uppercase tracking-[0.18em] ${
                  isLight ? 'text-[#92714F]' : 'text-emerald-400'
                }`}
                style={{ fontFamily: FONT_MONO }}
              >
                {t('nav.groups.production')} · {BRAND.shortName}
              </p>
              <div className="flex items-center gap-3">
                <h2 className={`text-2xl font-semibold tracking-tight ${isLight ? 'text-[#30251F]' : 'text-slate-50'}`}>
                  {t('production.title')}
                </h2>
                {isCompleted ? (
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold border ${
                      isLight
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-emerald-400/15 text-emerald-300 border-emerald-400/30'
                    }`}
                  >
                    <Lock className="w-3 h-3" />
                    COMPLETED &amp; LOCKED
                  </span>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold border ${
                      isLight
                        ? 'bg-amber-50 text-amber-800 border-amber-300'
                        : 'bg-amber-400/15 text-amber-300 border-amber-400/30'
                    }`}
                  >
                    DRAFT
                  </span>
                )}
                {isDirty && (
                  <span className={`text-xs font-medium animate-pulse ${isLight ? 'text-amber-700' : 'text-amber-400'}`}>
                    (Unsaved changes)
                  </span>
                )}
              </div>
              <p className={`text-xs mt-1 ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                {t('production.subtitle')}
              </p>
            </div>

            {/* Top Toolbar Controls: Date & Exports */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 w-full md:w-auto">
              {/* Row 1 on mobile: Date Input + Export Language */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                {/* Date Input */}
                <div className="relative flex items-center flex-1 sm:flex-initial">
                  <Calendar className={`w-4 h-4 absolute left-3 pointer-events-none ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`} />
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => handleDateChange(e.target.value)}
                    className={`w-full sm:w-auto pl-9 pr-3 py-2 sm:py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer focus:outline-none focus:ring-1 ${
                      isLight
                        ? 'bg-[#FAF8F5] border border-[#D8CEC3] text-[#30251F] hover:border-[#B08D62] focus:border-[#49372B] focus:ring-[#B08D62]'
                        : 'bg-slate-950 border border-slate-700 hover:border-slate-600 focus:border-emerald-400 text-slate-200 focus:ring-emerald-400'
                    }`}
                  />
                </div>

                {/* Language Selector for Exports */}
                <div
                  className={`inline-flex items-center p-0.5 rounded-md border shrink-0 ${
                    isLight ? 'bg-[#FAF8F5] border-[#D8CEC3]' : 'bg-slate-950 border-slate-700 shadow-inner'
                  }`}
                >
                  <Languages className={`w-3.5 h-3.5 ml-1.5 mr-1 ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`} />
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setExportLanguage('en')}
                      className={`px-2 py-1 text-xs font-medium rounded transition-all ${
                        exportLanguage === 'en'
                          ? isLight
                            ? 'bg-[#49372B] text-white shadow-xs font-bold'
                            : 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/30'
                          : isLight
                            ? 'text-[#6B5B52] hover:text-[#30251F]'
                            : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="Export in English"
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportLanguage('gu')}
                      className={`px-2 py-1 text-xs font-medium rounded transition-all ${
                        exportLanguage === 'gu'
                          ? isLight
                            ? 'bg-[#49372B] text-white shadow-xs font-bold'
                            : 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/30'
                          : isLight
                            ? 'text-[#6B5B52] hover:text-[#30251F]'
                            : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="ગુજરાતીમાં એક્સપોર્ટ કરો (Export in Gujarati)"
                    >
                      ગુજરાતી
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 2 on mobile: View Mode (full width) + Export PDF & Excel (2-col grid on mobile, inline on sm+) */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                <ViewModeToggle mode={viewMode} onChange={setViewMode} className="w-full sm:w-auto justify-center" />
                <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                  {/* Export PDF */}
                  <button
                    type="button"
                    disabled={exportingPdf}
                    onClick={handleExportPdf}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-md text-xs font-medium transition-all disabled:opacity-50 ${
                      isLight
                        ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border border-[#D8CEC3] text-[#30251F]'
                        : 'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200'
                    }`}
                  >
                    {exportingPdf ? (
                      <Loader2 className={`w-3.5 h-3.5 animate-spin ${isLight ? 'text-rose-600' : 'text-rose-400'}`} />
                    ) : (
                      <FileText className={`w-3.5 h-3.5 ${isLight ? 'text-rose-600' : 'text-rose-400'}`} />
                    )}
                    <span className="truncate">Export PDF {exportLanguage === 'gu' ? '(ગુજ)' : ''}</span>
                  </button>

                  {/* Export Excel */}
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-md text-xs font-medium transition-all ${
                      isLight
                        ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border border-[#D8CEC3] text-[#30251F]'
                        : 'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200'
                    }`}
                  >
                    <FileSpreadsheet className={`w-3.5 h-3.5 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`} />
                    <span className="truncate">Export Excel {exportLanguage === 'gu' ? '(ગુજ)' : ''}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Shift Switcher & Shift Information Sub-bar */}
          <div className={`mt-4 sm:mt-5 pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
            {/* Shift Buttons */}
            <div className={`grid grid-cols-2 sm:inline-flex w-full sm:w-auto p-1 rounded-md border ${isLight ? 'bg-[#FAF8F5] border-[#D8CEC3]' : 'bg-slate-950 border-slate-800'}`}>
              <button
                type="button"
                onClick={() => handleShiftChange(ShiftType.DAY)}
                className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 sm:py-1.5 rounded text-xs font-semibold transition-all ${
                  selectedShift === ShiftType.DAY
                    ? isLight
                      ? 'bg-[#49372B] text-white font-bold shadow-xs'
                      : 'bg-emerald-400 text-slate-950 font-bold'
                    : isLight
                      ? 'text-[#6B5B52] hover:text-[#30251F]'
                      : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sun className="w-3.5 h-3.5 shrink-0" />
                <span>{t('production.dayShift')}</span>
              </button>
              <button
                type="button"
                onClick={() => handleShiftChange(ShiftType.NIGHT)}
                className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 sm:py-1.5 rounded text-xs font-semibold transition-all ${
                  selectedShift === ShiftType.NIGHT
                    ? isLight
                      ? 'bg-[#92714F] text-white font-bold shadow-xs'
                      : 'bg-sky-400 text-slate-950 font-bold'
                    : isLight
                      ? 'text-[#6B5B52] hover:text-[#30251F]'
                      : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Moon className="w-3.5 h-3.5 shrink-0" />
                <span>{t('production.nightShift')}</span>
              </button>
            </div>

            {/* Active Details String */}
            <div className={`text-[11px] sm:text-xs font-medium flex flex-wrap items-center justify-center sm:justify-end gap-x-2 gap-y-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`} style={{ fontFamily: FONT_MONO }}>
              <span className={`font-semibold whitespace-nowrap ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>{formatFriendlyDate(selectedDate)}</span>
              <span className={isLight ? 'text-[#D8CEC3]' : 'text-slate-600'}>•</span>
              <span className={`font-semibold whitespace-nowrap ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}>{selectedShift} Shift</span>
              <span className={`hidden sm:inline ${isLight ? 'text-[#D8CEC3]' : 'text-slate-600'}`}>•</span>
              <span className={`whitespace-nowrap ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>{getShiftTimingText(selectedShift)}</span>
            </div>
          </div>
        </div>

        {/* ── Content States ────────────────────────────────────────────────── */}
        {loading ? (
          <div
            className={`flex flex-col items-center justify-center p-16 rounded-2xl border ${
              isLight ? 'border-[#E6E0D8] bg-white text-[#6B5B52]' : 'border-slate-800 bg-slate-900/40 text-slate-300'
            }`}
          >
            <Loader2 className={`w-8 h-8 animate-spin mb-3 ${isLight ? 'text-[#B08D62]' : 'text-amber-500'}`} />
            <p className="text-sm font-medium">Loading production sheet...</p>
          </div>
        ) : error ? (
          <div
            className={`flex flex-col items-center justify-center p-12 rounded-2xl border text-center ${
              isLight
                ? 'border-rose-300 bg-rose-50 text-rose-800'
                : 'border-red-500/30 bg-red-500/10 text-red-200'
            }`}
          >
            <AlertCircle className={`w-10 h-10 mb-2 ${isLight ? 'text-rose-600' : 'text-red-400'}`} />
            <h3 className="text-base font-semibold">Failed to Load Production Data</h3>
            <p className={`text-xs mt-1 max-w-md ${isLight ? 'text-rose-700' : 'text-red-300/80'}`}>{error}</p>
            <button
              onClick={() => void loadSheetData()}
              className="mt-4 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-sm"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* Table */}
            <ProductionTable
              rows={rows}
              onChangeRow={handleRowChange}
              isReadOnly={isReadOnly}
              fabricOptions={fabricOptions}
              viewMode={viewMode}
              useBeamInDailyProduction={useBeamInDailyProduction}
            />

            {/* ── Bottom Summary & Actions Bar ─────────────────────────────── */}
            <div
              className={`rounded-lg border p-5 space-y-4 ${
                isLight ? 'border-[#E6E0D8] bg-white shadow-sm' : 'border-slate-800 bg-slate-900/50 backdrop-blur'
              }`}
            >
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {/* Total Production */}
                <div
                  className={`rounded-md border p-3.5 flex flex-col ${
                    isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <span className={`text-[11px] uppercase font-medium tracking-[0.14em] ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`} style={{ fontFamily: FONT_MONO }}>
                    {t('common.total')} {t('production.title')}
                  </span>
                  <span className={`text-2xl font-semibold mt-1 ${isLight ? 'text-[#30251F]' : 'text-slate-50'}`} style={{ fontFamily: FONT_MONO }}>
                    {liveTotals.totalMeters.toLocaleString('en-IN')}{' '}
                    <span className={`text-xs font-normal ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>m</span>
                  </span>
                </div>

                {/* Running Looms */}
                <div
                  className={`rounded-md border p-3.5 flex flex-col ${
                    isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <span className={`text-[11px] uppercase font-medium tracking-[0.14em] ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`} style={{ fontFamily: FONT_MONO }}>
                    {t('home.running')}
                  </span>
                  <span className={`text-2xl font-semibold mt-1 ${isLight ? 'text-emerald-800' : 'text-emerald-400'}`} style={{ fontFamily: FONT_MONO }}>
                    {liveTotals.running}
                  </span>
                </div>

                {/* Stopped Looms */}
                <div
                  className={`rounded-md border p-3.5 flex flex-col ${
                    isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <span className={`text-[11px] uppercase font-medium tracking-[0.14em] ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`} style={{ fontFamily: FONT_MONO }}>
                    {t('home.stopped')}
                  </span>
                  <span className={`text-2xl font-semibold mt-1 ${isLight ? 'text-rose-800' : 'text-rose-400'}`} style={{ fontFamily: FONT_MONO }}>
                    {liveTotals.stopped}
                  </span>
                </div>

                {/* Maintenance Looms */}
                <div
                  className={`rounded-md border p-3.5 flex flex-col ${
                    isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <span className={`text-[11px] uppercase font-medium tracking-[0.14em] ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`} style={{ fontFamily: FONT_MONO }}>
                    {t('home.maintenance')}
                  </span>
                  <span className={`text-2xl font-semibold mt-1 ${isLight ? 'text-amber-800' : 'text-amber-300'}`} style={{ fontFamily: FONT_MONO }}>
                    {liveTotals.maintenance}
                  </span>
                </div>

                {/* Average Efficiency */}
                <div
                  className={`rounded-md border p-3.5 flex flex-col col-span-2 sm:col-span-1 ${
                    isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <span className={`text-[11px] uppercase font-medium tracking-[0.14em] ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`} style={{ fontFamily: FONT_MONO }}>
                    {t('home.avgEfficiency')}
                  </span>
                  <span className={`text-2xl font-semibold mt-1 ${isLight ? 'text-[#30251F]' : 'text-slate-50'}`} style={{ fontFamily: FONT_MONO }}>
                    {liveTotals.avgEff !== null ? `${liveTotals.avgEff.toFixed(2)}%` : '—'}
                  </span>
                </div>
              </div>

              {/* Sheet Notes Input */}
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-400'}`} style={{ fontFamily: FONT_MONO }}>
                  {t('common.remarks')}
                </label>
                <textarea
                  rows={2}
                  disabled={isReadOnly}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="Record overall shift issues, maintenance remarks, or power downtime..."
                  className={`w-full px-3 py-2 rounded-md text-xs disabled:opacity-60 resize-none transition-colors focus:outline-none focus:ring-1 ${
                    isLight
                      ? 'bg-[#FAF8F5] border border-[#D8CEC3] text-[#30251F] placeholder-[#8A786E] focus:border-[#49372B] focus:ring-[#B08D62]'
                      : 'bg-slate-950 border border-slate-700 hover:border-slate-600 focus:border-emerald-400 text-slate-200 placeholder-slate-500 focus:ring-emerald-400'
                  }`}
                />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className={`text-xs font-medium ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                  {isCompleted ? (
                    <span className={`flex items-center gap-1.5 font-semibold ${isLight ? 'text-emerald-800' : 'text-emerald-400'}`}>
                      <Lock className="w-3.5 h-3.5" />
                      Locked sheet. Changes require authorized reopening.
                    </span>
                  ) : (
                    <span>
                      {rows.length} looms registered for recording. Enter meters to compute efficiency.
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Reset Sheet Button */}
                  {canEdit && (currentSheet ? !isCompleted || canReopen : isDirty) && (
                    <button
                      type="button"
                      onClick={() => setConfirmResetOpen(true)}
                      disabled={saving || completing || reopening || resetting}
                      className={`inline-flex min-h-10 items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors disabled:opacity-50 ${
                        isLight
                          ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                          : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      } ${FOCUS}`}
                    >
                      {resetting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                      Reset Sheet
                    </button>
                  )}

                  {/* Reopen Button for Admin/Manager when completed */}
                  {isCompleted && canReopen && (
                    <button
                      type="button"
                      onClick={handleReopen}
                      disabled={reopening}
                      className={`inline-flex min-h-10 items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors disabled:opacity-50 ${
                        isLight
                          ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 shadow-xs'
                          : 'bg-amber-400/10 hover:bg-amber-400/20 text-amber-300 border border-amber-400/30'
                      } ${FOCUS}`}
                    >
                      {reopening ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Unlock className="w-3.5 h-3.5" />}
                      Reopen Sheet
                    </button>
                  )}

                  {/* Save Draft Button */}
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => handleSave(ProductionSheetStatus.DRAFT)}
                      disabled={saving || completing}
                      className={`inline-flex min-h-10 items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors disabled:opacity-50 ${
                        isLight
                          ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border border-[#D8CEC3] text-[#30251F]'
                          : 'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200'
                      } ${FOCUS}`}
                    >
                      {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className={`w-3.5 h-3.5 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`} />}
                      {t('common.save')}
                    </button>
                  )}

                  {/* Complete Sheet Button */}
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => handleSave(ProductionSheetStatus.COMPLETED)}
                      disabled={saving || completing}
                      className={`inline-flex min-h-10 items-center gap-2 px-5 py-2 rounded-md text-xs font-semibold text-white transition-colors disabled:opacity-50 shadow-sm ${
                        isLight
                          ? 'bg-[#49372B] hover:bg-[#30251F]'
                          : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                      } ${FOCUS}`}
                    >
                      {completing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      {t('production.saveShift')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {/* ── Reset Sheet Confirmation Modal ── */}
      {confirmResetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
          onClick={() => !resetting && setConfirmResetOpen(false)}
        >
          <div
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4 ${
              isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-slate-100'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-full bg-rose-500/15 text-rose-500">
                <RotateCcw size={20} />
              </div>
              <div>
                <h3 className="text-sm font-bold">Reset Production Sheet</h3>
                <p className={`text-xs font-mono ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>
                  {formatFriendlyDate(selectedDate)} • {selectedShift} SHIFT
                </p>
              </div>
            </div>

            <p className={`text-xs leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>
              {currentSheet
                ? 'Are you sure you want to reset this production sheet? All recorded entries for this date and shift will be cleared, and any deducted beam meters will be restored.'
                : 'Are you sure you want to clear your unsaved changes and reset this sheet to 0 meters?'}
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={resetting}
                onClick={() => setConfirmResetOpen(false)}
                className={`px-4 py-2 rounded-lg border text-xs font-semibold ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#6B5B52] hover:bg-[#FAF8F5]'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={handleConfirmResetSheet}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold disabled:opacity-60"
              >
                {resetting ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
                <span>Reset Sheet</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <GlobalFooter className="mt-12" />
    </div>
  );
};
