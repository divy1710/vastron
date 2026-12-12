import React, { useState, useRef } from 'react';
import { useTheme } from '@/context/ThemeContext';
import {
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  ShieldAlert,
  Database,
  Layers,
  FileCheck,
  Archive,
  RefreshCw,
  Cpu,
  Workflow,
  Users,
  RotateCw,
  Disc,
  FileSpreadsheet,
  Lock,
  Factory,
  CheckSquare,
  Square,
  SlidersHorizontal,
  Combine,
  Receipt,
  Truck,
  ClipboardCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  backupClientService,
  BACKUP_MODULE_OPTIONS,
  type BackupModuleKey,
  type ValidateBackupResult,
  type RestoreSummary,
} from '../services/backup.service';

const MODULE_ICONS: Record<BackupModuleKey, React.ComponentType<{ size?: number; className?: string }>> = {
  machine: Cpu,
  production: Workflow,
  yarn: Layers,
  fabric: FileSpreadsheet,
  beam: Disc,
  payroll: Users,
  tfo: RotateCw,
  sizing: Combine,
  sales_purchase: Receipt,
  grey_delivery: Truck,
  fabric_defect: ClipboardCheck,
  users: Lock,
  factory: Factory,
};

interface BackupRestoreSectionProps {
  targetFactoryId?: string;
}

export const BackupRestoreSection: React.FC<BackupRestoreSectionProps> = ({ targetFactoryId }) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  // ─── Export Mode State ──────────────────────────────────────────────────────
  const [exportScope, setExportScope] = useState<'FULL' | 'MODULE'>('FULL');
  const [selectedExportModules, setSelectedExportModules] = useState<BackupModuleKey[]>([
    'machine',
    'production',
    'yarn',
    'fabric',
    'beam',
  ]);
  const [exportLoading, setExportLoading] = useState(false);
  const [quickDownloadingModule, setQuickDownloadingModule] = useState<string | null>(null);
  const [lastExportedFile, setLastExportedFile] = useState<string | null>(null);

  // ─── Import & Validation State ──────────────────────────────────────────────
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<ValidateBackupResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ─── Restore Scope State ────────────────────────────────────────────────────
  const [restoreScope, setRestoreScope] = useState<'ALL' | 'SELECTED'>('ALL');
  const [selectedRestoreModules, setSelectedRestoreModules] = useState<string[]>([]);
  const [restoreMode, setRestoreMode] = useState<'REPLACE' | 'MERGE'>('REPLACE');
  const [restoring, setRestoring] = useState(false);
  const [confirmationPhrase, setConfirmationPhrase] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [restoreSummary, setRestoreSummary] = useState<RestoreSummary | null>(null);

  // ─── 1. Export Handlers ─────────────────────────────────────────────────────
  const handleExportBackup = async (specificModule?: BackupModuleKey) => {
    setExportLoading(true);
    if (specificModule) {
      setQuickDownloadingModule(specificModule);
    }
    try {
      let modulesToExport: string[] | undefined;
      if (specificModule) {
        modulesToExport = [specificModule];
      } else if (exportScope === 'MODULE') {
        if (selectedExportModules.length === 0) {
          toast.error('Please select at least one module to back up.');
          setExportLoading(false);
          setQuickDownloadingModule(null);
          return;
        }
        modulesToExport = selectedExportModules;
      }

      const filename = await backupClientService.downloadBackup(modulesToExport, targetFactoryId);
      setLastExportedFile(filename);
      toast.success(`Backup archive created and downloaded: ${filename}`);
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to generate backup.';
      toast.error(msg);
    } finally {
      setExportLoading(false);
      setQuickDownloadingModule(null);
    }
  };

  const toggleExportModule = (id: BackupModuleKey) => {
    setSelectedExportModules((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id],
    );
  };

  const handleSelectAllExport = () => {
    setSelectedExportModules(BACKUP_MODULE_OPTIONS.map((m) => m.id));
  };

  const handleDeselectAllExport = () => {
    setSelectedExportModules([]);
  };

  // ─── 2. Handle File Selection & Validation ──────────────────────────────────
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.zip')) {
      toast.error('Only .zip backup archives are supported.');
      return;
    }

    setSelectedFile(file);
    setValidationResult(null);
    setRestoreSummary(null);
    setValidating(true);

    try {
      const result = await backupClientService.validateBackup(file, targetFactoryId);
      setValidationResult(result);
      if (result.valid) {
        const avail = result.availableModules || [];
        setSelectedRestoreModules(avail);
        setRestoreScope('ALL');
        toast.success(
          `Archive validated: ${result.scope === 'MODULE' ? 'Module-wise' : 'Full'} backup (${result.totalRecords} records).`,
        );
      } else {
        toast.error('Backup archive validation failed. See error details below.');
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Archive validation failed.';
      toast.error(msg);
    } finally {
      setValidating(false);
    }
  };

  const toggleRestoreModule = (modId: string) => {
    setSelectedRestoreModules((prev) =>
      prev.includes(modId) ? prev.filter((m) => m !== modId) : [...prev, modId],
    );
  };

  // ─── 3. Trigger Restore ─────────────────────────────────────────────────────
  const handleExecuteRestore = async () => {
    if (!selectedFile) return;

    if (restoreMode === 'REPLACE') {
      if (confirmationPhrase !== 'RESTORE COMPANY DATA') {
        toast.error('Please type the exact confirmation phrase to proceed.');
        return;
      }
    }

    const modulesToApply =
      restoreScope === 'SELECTED' ? selectedRestoreModules : undefined;

    if (restoreScope === 'SELECTED' && (!modulesToApply || modulesToApply.length === 0)) {
      toast.error('Please select at least one module to restore.');
      return;
    }

    setRestoring(true);
    setShowConfirmModal(false);

    try {
      let summary: RestoreSummary;
      if (restoreMode === 'REPLACE') {
        summary = await backupClientService.restoreFullReplace(
          selectedFile,
          confirmationPhrase,
          modulesToApply,
          targetFactoryId,
        );
        toast.success('Company dataset updated successfully from backup.');
      } else {
        summary = await backupClientService.restoreMerge(selectedFile, modulesToApply, targetFactoryId);
        toast.success('Dataset merged successfully without overwriting.');
      }
      setRestoreSummary(summary);
      setConfirmationPhrase('');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Restoration failed.';
      toast.error(msg);
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* ────────────────────────────────────────────────────────────────────────── */}
      {/* SECTION 1: CREATE BACKUP (FULL OR SELECTED MODULES)                        */}
      {/* ────────────────────────────────────────────────────────────────────────── */}
      <div className={`rounded-2xl p-6 sm:p-8 border ${
        isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'glass border-slate-800'
      }`}>
        <div className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b ${
          isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
        }`}>
          <div>
            <div className="flex items-center gap-2">
              <Archive className={isLight ? 'text-[#49372B]' : 'text-blue-400'} size={22} />
              <h3 className={`text-lg font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>Company Backup & Export</h3>
            </div>
            <p className={`text-xs mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Generate a standalone, SHA-256 verified ZIP archive. Choose a comprehensive full backup or export selected individual modules.
            </p>
          </div>

          {/* Scope Selector Tabs */}
          <div className={`flex items-center p-1 rounded-xl border shrink-0 ${
            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-900/80 border-slate-850'
          }`}>
            <button
              type="button"
              onClick={() => setExportScope('FULL')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                exportScope === 'FULL'
                  ? 'bg-[#49372B] text-white shadow-md'
                  : (isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-slate-200')
              }`}
            >
              <Database size={13} />
              <span>Full Backup (All Modules)</span>
            </button>
            <button
              type="button"
              onClick={() => setExportScope('MODULE')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                exportScope === 'MODULE'
                  ? 'bg-[#49372B] text-white shadow-md'
                  : (isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-slate-200')
              }`}
            >
              <SlidersHorizontal size={13} />
              <span>Selected Modules Backup</span>
            </button>
          </div>
        </div>

        {/* ─── FULL BACKUP VIEW ─── */}
        {exportScope === 'FULL' && (
          <div className="mt-6 space-y-6 animate-fade-in">
            <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl border ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-900/60 border-slate-800'
            }`}>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <span className={isLight ? 'text-[#30251F]' : 'text-white'}>Complete Factory Snapshot</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                    isLight
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  }`}>
                    ALL 9 MODULES
                  </span>
                </div>
                <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                  Includes Loom Machines, Production Sheets, Yarn & Fabric Masters, Beams, Payroll & Attendance, TFO Job-Work, and User Accounts.
                </p>
              </div>

              <button
                id="btn-create-full-backup"
                type="button"
                onClick={() => handleExportBackup()}
                disabled={exportLoading}
                className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#49372B] hover:bg-[#30251F] active:scale-98 transition-all shadow-md disabled:opacity-50 shrink-0"
              >
                {exportLoading && !quickDownloadingModule ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Archiving All Modules...</span>
                  </>
                ) : (
                  <>
                    <Download size={16} />
                    <span>Download Full Backup</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* ─── MODULE-WISE BACKUP VIEW ─── */}
        {exportScope === 'MODULE' && (
          <div className="mt-6 space-y-4 animate-fade-in">
            {/* Action Bar */}
            <div className={`flex flex-wrap items-center justify-between gap-3 pb-3 border-b text-xs ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-850'
            }`}>
              <div className="flex items-center gap-2">
                <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Select Modules to Export:</span>
                <span className={`px-2 py-0.5 rounded-full border font-mono font-bold text-[11px] ${
                  isLight
                    ? 'bg-[#FAF8F5] text-[#49372B] border-[#E6E0D8]'
                    : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                }`}>
                  {selectedExportModules.length} of {BACKUP_MODULE_OPTIONS.length} Selected
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAllExport}
                  className={`px-2.5 py-1 rounded-lg border transition-colors ${
                    isLight
                      ? 'text-[#6B5B52] hover:text-[#30251F] bg-[#FAF8F5] hover:bg-[#EFECE6] border-[#E6E0D8]'
                      : 'text-slate-400 hover:text-white bg-slate-800/60 hover:bg-slate-800 border-slate-700/60'
                  }`}
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={handleDeselectAllExport}
                  className={`px-2.5 py-1 rounded-lg border transition-colors ${
                    isLight
                      ? 'text-[#6B5B52] hover:text-[#30251F] bg-[#FAF8F5] hover:bg-[#EFECE6] border-[#E6E0D8]'
                      : 'text-slate-400 hover:text-white bg-slate-800/60 hover:bg-slate-800 border-slate-700/60'
                  }`}
                >
                  Clear Selection
                </button>
                <button
                  type="button"
                  onClick={() => handleExportBackup()}
                  disabled={exportLoading || selectedExportModules.length === 0}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#49372B] hover:bg-[#30251F] active:scale-98 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed ml-2"
                >
                  {exportLoading && !quickDownloadingModule ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      <span>Exporting ({selectedExportModules.length})...</span>
                    </>
                  ) : (
                    <>
                      <Download size={13} />
                      <span>Export Selected Modules ({selectedExportModules.length})</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Modules Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {BACKUP_MODULE_OPTIONS.map((mod) => {
                const Icon = MODULE_ICONS[mod.id] || Layers;
                const isSelected = selectedExportModules.includes(mod.id);
                const isQuickLoading = quickDownloadingModule === mod.id;

                return (
                  <div
                    key={mod.id}
                    className={`relative rounded-xl border p-4 transition-all flex flex-col justify-between ${
                      isSelected
                        ? (isLight ? 'bg-[#FAF8F5] border-[#49372B] ring-1 ring-[#49372B] shadow-sm' : 'bg-blue-950/25 border-blue-500/40 shadow-sm')
                        : (isLight ? 'bg-white border-[#E6E0D8] hover:border-[#92714F]' : 'bg-slate-900/40 border-slate-800/80 hover:border-slate-700')
                    }`}
                  >
                    <div>
                      {/* Header with Checkbox & Quick Download */}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div
                          onClick={() => toggleExportModule(mod.id)}
                          className="flex items-center gap-2 cursor-pointer select-none"
                        >
                          {isSelected ? (
                            <CheckSquare size={16} className={isLight ? 'text-[#49372B] shrink-0' : 'text-blue-400 shrink-0'} />
                          ) : (
                            <Square size={16} className={isLight ? 'text-[#92714F] shrink-0' : 'text-slate-600 shrink-0'} />
                          )}
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center border ${
                            isLight
                              ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#49372B]'
                              : 'bg-slate-800 border-transparent text-slate-300'
                          }`}>
                            <Icon size={14} />
                          </div>
                          <span className={`text-xs font-bold leading-tight ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                            {mod.name}
                          </span>
                        </div>

                        {/* Quick 1-click single module download */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleExportBackup(mod.id);
                          }}
                          disabled={exportLoading}
                          title={`Quick download only ${mod.name}`}
                          className={`p-1.5 rounded-lg border transition-colors disabled:opacity-40 ${
                            isLight
                              ? 'text-[#6B5B52] hover:text-[#30251F] bg-[#FAF8F5] hover:bg-[#EFECE6] border-[#E6E0D8]'
                              : 'text-slate-400 hover:text-white bg-slate-800/50 hover:bg-slate-700 border-slate-700/60'
                          }`}
                        >
                          {isQuickLoading ? (
                            <Loader2 size={13} className={`animate-spin ${isLight ? 'text-[#49372B]' : 'text-blue-400'}`} />
                          ) : (
                            <Download size={13} />
                          )}
                        </button>
                      </div>

                      <p className={`text-[11px] leading-relaxed pl-6 mb-3 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                        {mod.description}
                      </p>
                    </div>

                    <div className={`flex items-center justify-between pt-2 border-t text-[10px] font-mono pl-6 ${
                      isLight ? 'border-[#E6E0D8] text-[#92714F]' : 'border-slate-800/60 text-slate-500'
                    }`}>
                      <span className="uppercase">{mod.badge}</span>
                      <span>{mod.collections.length} collection(s)</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Informational badges */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
          <div className={`p-4 rounded-xl border ${
            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-800/40 border-slate-800'
          }`}>
            <div className={`flex items-center gap-2 text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
              <Database size={14} className={isLight ? 'text-[#49372B]' : 'text-blue-400'} />
              <span>Full Data Preservation</span>
            </div>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Preserves MongoDB ObjectIDs, relationships, cut-marks, payroll settings, and twister reconciliation ledgers.
            </p>
          </div>

          <div className={`p-4 rounded-xl border ${
            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-800/40 border-slate-800'
          }`}>
            <div className={`flex items-center gap-2 text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
              <FileCheck size={14} className="text-emerald-600 dark:text-emerald-400" />
              <span>SHA-256 Checksums</span>
            </div>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Every collection file is hashed with SHA-256 to ensure zero corruption or tampering during download or upload.
            </p>
          </div>

          <div className={`p-4 rounded-xl border ${
            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-800/40 border-slate-800'
          }`}>
            <div className={`flex items-center gap-2 text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
              <ShieldAlert size={14} className="text-amber-600 dark:text-amber-400" />
              <span>Zero Token Leakage</span>
            </div>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              User credentials include bcrypt hashes for continuity. Active session cookies and JWT secrets are strictly excluded.
            </p>
          </div>
        </div>

        {lastExportedFile && (
          <div className={`mt-4 p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            isLight
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
          }`}>
            <CheckCircle2 size={16} className="shrink-0" />
            <span>
              Last backup generated: <strong>{lastExportedFile}</strong>
            </span>
          </div>
        )}
      </div>

      {/* ────────────────────────────────────────────────────────────────────────── */}
      {/* SECTION 2: IMPORT, VALIDATE & RESTORE                                      */}
      {/* ────────────────────────────────────────────────────────────────────────── */}
      <div className={`glass rounded-2xl p-6 sm:p-8 border ${
        isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'border-slate-800'
      }`}>
        <div className={`pb-6 border-b ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
          <div className="flex items-center gap-2">
            <Upload className={isLight ? 'text-[#49372B]' : 'text-indigo-400'} size={22} />
            <h3 className={`text-lg font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>Restore & Import Company Backup</h3>
          </div>
          <p className={`text-xs mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Upload an existing VASTRON backup archive (.zip). You can restore all modules or selectively pick specific modules to restore.
          </p>
        </div>

        {/* Step A: File Upload / Dropzone */}
        <div className="mt-6">
          <label className={`block text-xs font-semibold mb-2 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
            Select Backup Archive (.zip)
          </label>
          <div
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer border-2 border-dashed rounded-xl p-6 text-center transition-all group ${
              isLight
                ? 'border-[#D8CEC3] hover:border-[#49372B] bg-[#FAF8F5]'
                : 'border-slate-700 hover:border-blue-500/50 bg-slate-900/50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".zip,application/zip"
              className="hidden"
              onChange={handleFileChange}
            />
            <div className="flex flex-col items-center justify-center gap-2">
              <div className={`p-3 rounded-full transition-colors ${
                isLight
                  ? 'bg-white text-[#49372B] border border-[#E6E0D8] group-hover:bg-[#49372B] group-hover:text-white'
                  : 'bg-slate-800 text-slate-300 group-hover:text-blue-400 group-hover:bg-blue-500/10'
              }`}>
                <Upload size={20} />
              </div>
              <p className={`text-sm font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                {selectedFile ? selectedFile.name : 'Click to select or drag and drop backup file'}
              </p>
              <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
                {selectedFile
                  ? `${(selectedFile.size / 1024).toFixed(1)} KB`
                  : 'ZIP archive format (up to 50MB)'}
              </p>
            </div>
          </div>
        </div>

        {/* Validation Progress */}
        {validating && (
          <div className={`mt-4 flex items-center gap-2 text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            <Loader2 size={14} className={`animate-spin ${isLight ? 'text-[#49372B]' : 'text-blue-400'}`} />
            <span>Validating archive integrity, checksums, and schema...</span>
          </div>
        )}

        {/* Validation Errors */}
        {validationResult && !validationResult.valid && (
          <div className={`mt-6 p-4 rounded-xl border text-xs space-y-2 ${
            isLight
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}>
            <div className="flex items-center gap-2 font-semibold">
              <XCircle size={16} />
              <span>Archive Validation Failed</span>
            </div>
            <ul className={`list-disc list-inside space-y-1 ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
              {validationResult.errors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Step B: Archive Metadata & Collection Preview */}
        {validationResult && validationResult.valid && validationResult.manifest && (
          <div className="mt-6 space-y-6 animate-fade-in">
            {/* Validation Banner */}
            <div className={`p-4 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              isLight
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
            }`}>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className={isLight ? 'text-emerald-700 shrink-0' : 'text-emerald-400 shrink-0'} />
                <span>
                  Archive Verified: <strong>{validationResult.manifest.backupFormat}</strong>
                  {validationResult.scope === 'MODULE' ? ' (Module-Specific)' : ' (Full Archive)'}
                </span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border ${
                  isLight
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                    : 'bg-emerald-950 text-emerald-400 border-emerald-800/60'
                }`}>
                  {validationResult.scope || 'FULL'}
                </span>
              </div>
              <span className={`text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                Created: {new Date(validationResult.manifest.createdAt).toLocaleString()}
              </span>
            </div>

            {/* Warnings */}
            {validationResult.warnings.length > 0 && (
              <div className={`p-4 rounded-xl border text-xs space-y-1 ${
                isLight
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
              }`}>
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle size={15} />
                  <span>Archive Notice</span>
                </div>
                {validationResult.warnings.map((w, idx) => (
                  <p key={idx} className={isLight ? 'text-amber-800' : 'text-amber-300/90'}>
                    {w}
                  </p>
                ))}
              </div>
            )}

            {/* Collection Inventory Table */}
            <div>
              <h4 className={`text-xs font-semibold mb-3 flex items-center justify-between ${
                isLight ? 'text-[#30251F]' : 'text-slate-300'
              }`}>
                <span className="flex items-center gap-2">
                  <Layers size={14} className={isLight ? 'text-[#49372B]' : 'text-blue-400'} />
                  <span>Collections in Archive ({validationResult.totalRecords} total records)</span>
                </span>
                <span className={`font-mono text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                  {validationResult.manifest.collections.length} collection files
                </span>
              </h4>
              <div className={`overflow-x-auto rounded-xl border ${
                isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
              }`}>
                <table className="w-full text-left text-xs">
                  <thead className={`border-b uppercase font-medium ${
                    isLight ? 'bg-[#FAF8F5] text-[#49372B] border-[#E6E0D8]' : 'bg-slate-800/60 text-slate-400 border-slate-800'
                  }`}>
                    <tr>
                      <th className="py-2.5 px-4">Collection</th>
                      <th className="py-2.5 px-4">Archived File</th>
                      <th className="py-2.5 px-4 text-right">Records</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${
                    isLight ? 'divide-[#E6E0D8] text-[#30251F]' : 'divide-slate-800/50 text-slate-300'
                  }`}>
                    {validationResult.manifest.collections.map((col, idx) => (
                      <tr key={idx} className={isLight ? 'hover:bg-[#FAF8F5]' : 'hover:bg-slate-800/20'}>
                        <td className={`py-2.5 px-4 font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{col.name}</td>
                        <td className={`py-2.5 px-4 font-mono text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{col.file}</td>
                        <td className={`py-2.5 px-4 text-right font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>{col.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Step C: Module-Wise Restore Filter */}
            {validationResult.availableModules && validationResult.availableModules.length > 0 && (
              <div className={`p-4 rounded-xl border space-y-3 ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-900/60 border-slate-800'
              }`}>
                <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b ${
                  isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                }`}>
                  <div className={`flex items-center gap-2 text-xs font-semibold ${
                    isLight ? 'text-[#30251F]' : 'text-white'
                  }`}>
                    <SlidersHorizontal size={14} className={isLight ? 'text-[#49372B]' : 'text-blue-400'} />
                    <span>Modules to Restore</span>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setRestoreScope('ALL')}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                        restoreScope === 'ALL'
                          ? isLight ? 'bg-[#49372B] text-white shadow-sm' : 'bg-blue-600 text-white'
                          : isLight ? 'text-[#6B5B52] hover:text-[#30251F] bg-white border border-[#E6E0D8]' : 'text-slate-400 hover:text-white bg-slate-800/60'
                      }`}
                    >
                      Restore All in Archive
                    </button>
                    <button
                      type="button"
                      onClick={() => setRestoreScope('SELECTED')}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                        restoreScope === 'SELECTED'
                          ? isLight ? 'bg-[#49372B] text-white shadow-sm' : 'bg-blue-600 text-white'
                          : isLight ? 'text-[#6B5B52] hover:text-[#30251F] bg-white border border-[#E6E0D8]' : 'text-slate-400 hover:text-white bg-slate-800/60'
                      }`}
                    >
                      Pick Specific Modules
                    </button>
                  </div>
                </div>

                {restoreScope === 'SELECTED' && (
                  <div className="pt-2 animate-fade-in">
                    <p className={`text-[11px] mb-2 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                      Choose which modules from this archive to apply to your factory database:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {validationResult.availableModules.map((modId) => {
                        const isSelected = selectedRestoreModules.includes(modId);
                        const opt = BACKUP_MODULE_OPTIONS.find((o) => o.id === modId);
                        const label = opt ? opt.name : modId.toUpperCase();

                        return (
                          <button
                            key={modId}
                            type="button"
                            onClick={() => toggleRestoreModule(modId)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                              isSelected
                                ? isLight
                                  ? 'bg-[#49372B]/10 border-[#49372B] text-[#49372B] font-semibold'
                                  : 'bg-blue-600/20 border-blue-500 text-blue-200'
                                : isLight
                                  ? 'bg-white border-[#E6E0D8] text-[#6B5B52] hover:text-[#30251F]'
                                  : 'bg-slate-800/40 border-slate-700/60 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {isSelected ? (
                              <CheckSquare size={13} className={isLight ? 'text-[#49372B]' : 'text-blue-400'} />
                            ) : (
                              <Square size={13} />
                            )}
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step D: Choose Restore Mode (Replace vs Merge) */}
            <div>
              <label className={`block text-xs font-semibold mb-3 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                Choose Restore Mode
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Mode A: Replace */}
                <div
                  onClick={() => setRestoreMode('REPLACE')}
                  className={`cursor-pointer rounded-xl p-4 border transition-all ${
                    restoreMode === 'REPLACE'
                      ? isLight
                        ? 'bg-rose-50/80 border-rose-500 shadow-sm'
                        : 'bg-rose-500/10 border-rose-500/50 shadow-lg shadow-rose-500/10'
                      : isLight
                        ? 'bg-white border-[#E6E0D8] hover:border-[#D8CEC3]'
                        : 'bg-slate-900/40 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className={`flex items-center gap-2 font-bold text-sm mb-1 ${
                    isLight ? 'text-rose-700' : 'text-rose-300'
                  }`}>
                    <ShieldAlert size={16} />
                    <span>Mode A: Clean Replace Restore</span>
                  </div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                    Replaces target company data with the validated backup records for the selected modules.
                    {restoreScope === 'SELECTED'
                      ? ' Unselected modules will remain completely untouched.'
                      : ' All modules in the archive will be replaced.'}
                  </p>
                </div>

                {/* Mode B: Merge */}
                <div
                  onClick={() => setRestoreMode('MERGE')}
                  className={`cursor-pointer rounded-xl p-4 border transition-all ${
                    restoreMode === 'MERGE'
                      ? isLight
                        ? 'bg-[#49372B]/5 border-[#49372B] shadow-sm'
                        : 'bg-blue-500/10 border-blue-500/50 shadow-lg shadow-blue-500/10'
                      : isLight
                        ? 'bg-white border-[#E6E0D8] hover:border-[#D8CEC3]'
                        : 'bg-slate-900/40 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className={`flex items-center gap-2 font-bold text-sm mb-1 ${
                    isLight ? 'text-[#49372B]' : 'text-blue-300'
                  }`}>
                    <RefreshCw size={16} />
                    <span>Mode B: Merge Import</span>
                  </div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                    Non-destructive import. Inserts new non-conflicting records while preserving existing records. Duplicate keys and machine numbers are safely skipped.
                  </p>
                </div>
              </div>
            </div>

            {/* Action Trigger */}
            <div className="pt-2 flex items-center justify-end">
              {restoreMode === 'REPLACE' ? (
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(true)}
                  disabled={restoring}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-500 active:scale-98 transition-all shadow-lg shadow-rose-500/25"
                >
                  <AlertTriangle size={16} />
                  <span>
                    Proceed to Replace Restore
                    {restoreScope === 'SELECTED' ? ` (${selectedRestoreModules.length} Modules)` : ''}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleExecuteRestore}
                  disabled={restoring}
                  className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold text-white active:scale-98 transition-all disabled:opacity-50 ${
                    isLight
                      ? 'bg-[#49372B] hover:bg-[#3d2e24] shadow-md shadow-[#49372B]/20'
                      : 'bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-500/25'
                  }`}
                >
                  {restoring ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Merging Records...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={16} />
                      <span>
                        Execute Merge Import
                        {restoreScope === 'SELECTED' ? ` (${selectedRestoreModules.length} Modules)` : ''}
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Step E: Restore Results Summary */}
        {restoreSummary && (
          <div className={`mt-8 p-6 rounded-xl border space-y-4 animate-fade-in ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/60 border-slate-800'
          }`}>
            <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}>
              <div className={`flex items-center gap-2 font-bold text-sm ${
                isLight ? 'text-emerald-700' : 'text-emerald-400'
              }`}>
                <CheckCircle2 size={18} />
                <span>Restoration Completed Successfully ({restoreSummary.mode} MODE)</span>
              </div>
              <span className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                {new Date(restoreSummary.restoredAt).toLocaleTimeString()}
              </span>
            </div>

            {restoreSummary.restoredModules && restoreSummary.restoredModules.length > 0 && (
              <div className={`text-xs flex items-center gap-2 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                <span>Restored Modules:</span>
                <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                  {restoreSummary.restoredModules.join(', ')}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div className={`p-3 rounded-lg border ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-800/40 border-slate-800'
              }`}>
                <span className={`block mb-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Total Inserted</span>
                <span className={`text-lg font-bold ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>{restoreSummary.totalInserted}</span>
              </div>
              <div className={`p-3 rounded-lg border ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-800/40 border-slate-800'
              }`}>
                <span className={`block mb-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Total Skipped</span>
                <span className={`text-lg font-bold ${isLight ? 'text-amber-700' : 'text-amber-400'}`}>{restoreSummary.totalSkipped}</span>
              </div>
              <div className={`p-3 rounded-lg border ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-800/40 border-slate-800'
              }`}>
                <span className={`block mb-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Safety Snapshot</span>
                <span className={`text-sm font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                  {restoreSummary.safetyBackupCreated ? 'Created' : 'Not Required'}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ────────────────────────────────────────────────────────────────────────── */}
      {/* REPLACE CONFIRMATION MODAL                                                 */}
      {/* ────────────────────────────────────────────────────────────────────────── */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className={`rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl border ${
            isLight
              ? 'bg-white border-rose-300 text-[#30251F]'
              : 'glass-card bg-slate-900 border-rose-500/30 text-slate-100'
          }`}>
            <div className={`flex items-center gap-3 pb-3 border-b ${
              isLight ? 'text-rose-700 border-[#E6E0D8]' : 'text-rose-400 border-slate-800'
            }`}>
              <div className={`p-2.5 rounded-xl ${isLight ? 'bg-rose-100' : 'bg-rose-500/20'}`}>
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 className={`text-base font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Confirm Replace Restore</h3>
                <p className={`text-xs ${isLight ? 'text-rose-700 font-medium' : 'text-rose-300'}`}>Destructive operation — requires verification</p>
              </div>
            </div>

            <div className={`space-y-3 text-xs leading-relaxed ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
              <p>
                You are about to replace records from{' '}
                <strong className={isLight ? 'text-[#30251F]' : 'text-white'}>{selectedFile?.name}</strong>.
              </p>
              {restoreScope === 'SELECTED' ? (
                <div className={`p-3 rounded-xl border ${
                  isLight
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-blue-500/10 border-blue-500/20 text-blue-300'
                }`}>
                  ℹ️ Only records for the <strong>{selectedRestoreModules.length} selected module(s)</strong> (
                  {selectedRestoreModules.join(', ')}) will be replaced. All other factory data will remain intact.
                </div>
              ) : (
                <div className={`p-3 rounded-xl border ${
                  isLight
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                }`}>
                  ⚠️ All collections included in this archive will be replaced.
                </div>
              )}
              <div className={`p-3 rounded-xl border ${
                isLight
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
              }`}>
                🛡️ A temporary safety snapshot is automatically captured. If any database write fails, the system will automatically roll back.
              </div>
              <p>
                To confirm this operation, please type <strong className={isLight ? 'text-[#30251F]' : 'text-white'}>RESTORE COMPANY DATA</strong> below:
              </p>
            </div>

            <input
              type="text"
              value={confirmationPhrase}
              onChange={(e) => setConfirmationPhrase(e.target.value)}
              placeholder="Type RESTORE COMPANY DATA"
              className={`w-full px-4 py-2.5 rounded-xl text-sm border focus:outline-none focus:border-rose-500 ${
                isLight
                  ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52]'
                  : 'bg-slate-800/60 border-slate-700 text-white placeholder-slate-500'
              }`}
            />

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowConfirmModal(false);
                  setConfirmationPhrase('');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteRestore}
                disabled={confirmationPhrase !== 'RESTORE COMPANY DATA' || restoring}
                className="flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 active:scale-98 transition-all shadow-lg shadow-rose-500/25 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {restoring ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Restoring Data...</span>
                  </>
                ) : (
                  <span>I understand, Replace Records</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
