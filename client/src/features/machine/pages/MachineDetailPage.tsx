import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Layers,
  Disc,
  Gauge,
  Percent,
  Clock,
  Edit2,
  Power,
  RotateCcw,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { UserRole } from '@/features/auth/types/auth.types';
import { GlobalFooter } from '@/components/common/GlobalFooter';
import type {
  Machine,
  UpdateMachineInput,
  UpdateMachineStatusInput,
  MachineLoadBeamInput,
  MachineUnloadBeamInput,
} from '../types/machine.types';
import { MachineStatus, MACHINE_STATUS_CONFIG } from '../types/machine.types';
import { MachineService } from '../services/machine.service';
import { MachineFormDialog } from '../components/MachineFormDialog';
import { MachineStatusDialog } from '../components/MachineStatusDialog';
import { MachineLoadBeamDialog } from '../components/MachineLoadBeamDialog';
import { MachineUnloadBeamDialog } from '../components/MachineUnloadBeamDialog';

const FONT_SANS = "'Fira Sans', var(--font-body, ui-sans-serif), system-ui, sans-serif";
const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

export const MachineDetailPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  const canManage = Boolean(
    user &&
      (user.role === UserRole.SUPER_ADMIN ||
        user.role === UserRole.FACTORY_ADMIN ||
        user.role === UserRole.MANAGER),
  );
  const canOperate = Boolean(
    user &&
      (user.role === UserRole.SUPER_ADMIN ||
        user.role === UserRole.FACTORY_ADMIN ||
        user.role === UserRole.MANAGER ||
        user.role === UserRole.OPERATOR),
  );

  const [machine, setMachine] = useState<Machine | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modals
  const [editOpen, setEditOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [loadBeamOpen, setLoadBeamOpen] = useState(false);
  const [unloadBeamOpen, setUnloadBeamOpen] = useState(false);

  const fetchMachine = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await MachineService.getMachineById(id);
      setMachine(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load machine';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchMachine();
  }, [fetchMachine]);

  const handleEditSubmit = async (data: UpdateMachineInput) => {
    if (!id) return;
    await MachineService.updateMachine(id, data);
    toast.success('Machine updated successfully.');
    void fetchMachine();
  };

  const handleStatusSubmit = async (_machineId: string, data: UpdateMachineStatusInput) => {
    if (!id) return;
    await MachineService.updateMachineStatus(id, data);
    toast.success('Machine status updated successfully.');
    void fetchMachine();
  };

  const handleLoadBeamSubmit = async (machineId: string, data: MachineLoadBeamInput) => {
    await MachineService.loadBeam(machineId, data);
    void fetchMachine();
  };

  const handleUnloadBeamSubmit = async (machineId: string, data: MachineUnloadBeamInput) => {
    await MachineService.unloadBeam(machineId, data);
    void fetchMachine();
  };

  const handleToggleActive = async () => {
    if (!id || !machine) return;
    try {
      const updated = await MachineService.toggleMachineActive(id);
      const actionLabel = updated.isActive ? 'activated' : 'deactivated';
      toast.success(`Machine ${machine.machineNumber} ${actionLabel}.`);
      void fetchMachine();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Action failed';
      toast.error(msg);
    }
  };

  if (loading) {
    return (
      <div
        className={`flex min-h-dvh flex-col items-center justify-center gap-3 ${
          isLight ? 'bg-[#F7F5F0] text-[#6B5B52]' : 'text-slate-400'
        }`}
        style={{
          backgroundColor: isLight ? '#F7F5F0' : 'var(--color-surface-950, #060d1f)',
          fontFamily: FONT_SANS,
        }}
      >
        <Loader2 size={32} className={`animate-spin ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
        <p className="text-sm font-medium">Loading machine details…</p>
      </div>
    );
  }

  if (error || !machine) {
    return (
      <div
        className={`flex min-h-dvh flex-col items-center justify-center p-4 ${
          isLight ? 'bg-[#F7F5F0] text-[#30251F]' : 'text-slate-100'
        }`}
        style={{
          backgroundColor: isLight ? '#F7F5F0' : 'var(--color-surface-950, #060d1f)',
          fontFamily: FONT_SANS,
        }}
      >
        <div
          className={`w-full max-w-md rounded-lg border p-6 text-center space-y-4 ${
            isLight ? 'border-[#E6E0D8] bg-white shadow-md' : 'border-slate-800 bg-slate-900/60'
          }`}
        >
          <AlertCircle size={36} className={`mx-auto ${isLight ? 'text-rose-600' : 'text-rose-400'}`} />
          <h2 className={`text-base font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>Machine Not Found</h2>
          <p className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>{error || 'The requested machine could not be retrieved.'}</p>
          <Link
            to="/machines"
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
              isLight
                ? 'bg-[#49372B] hover:bg-[#30251F] text-white shadow-sm'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
            } ${FOCUS}`}
          >
            <ArrowLeft size={14} /> Back to Machines
          </Link>
        </div>
      </div>
    );
  }

  const statusConfig = MACHINE_STATUS_CONFIG[machine.status];

  return (
    <div
      className={`flex flex-1 flex-col min-w-0 ${
        isLight ? 'bg-[#F7F5F0] text-[#30251F]' : 'text-slate-100'
      }`}
      style={{ fontFamily: FONT_SANS }}
    >
      {/* ── Main Body ── */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        {/* Breadcrumb Navigation */}
        <div className={`flex items-center justify-between border-b pb-4 ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
          <Link
            to="/machines"
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              isLight
                ? 'text-[#6B5B52] hover:bg-[#F5EBE1] hover:text-[#30251F]'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
            } ${FOCUS}`}
          >
            <ArrowLeft size={14} />
            <span>Back to Machine Management</span>
          </Link>

          <div className="flex items-center gap-2">
            {canOperate && (
              <button
                onClick={() => setStatusOpen(true)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3 py-1 text-xs font-medium transition-colors ${
                  isLight
                    ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] hover:bg-[#F5EBE1]'
                    : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                } ${FOCUS}`}
              >
                <Power size={13} className={isLight ? 'text-amber-600' : 'text-amber-400'} />
                <span>Change Status</span>
              </button>
            )}

            {canManage && (
              <button
                onClick={() => setEditOpen(true)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-md px-3.5 py-1 text-xs font-semibold text-white shadow-sm transition-colors ${
                  isLight
                    ? 'bg-[#49372B] hover:bg-[#30251F]'
                    : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                } ${FOCUS}`}
              >
                <Edit2 size={13} />
                <span>Edit Loom</span>
              </button>
            )}
          </div>
        </div>

        {/* Machine Identity Banner */}
        <div
          className={`flex flex-col gap-4 rounded-lg border p-6 md:flex-row md:items-center md:justify-between ${
            isLight ? 'border-[#E6E0D8] bg-white shadow-sm' : 'border-slate-800 bg-slate-900/50'
          }`}
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`text-2xl font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-50'}`}
                style={{ fontFamily: FONT_MONO }}
              >
                {machine.machineNumber}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                  isLight
                    ? machine.status === MachineStatus.RUNNING
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : machine.status === MachineStatus.STOPPED
                        ? 'border-rose-300 bg-rose-50 text-rose-800'
                        : 'border-amber-300 bg-amber-50 text-amber-800'
                    : `${statusConfig.bg} ${statusConfig.text} ${statusConfig.border}`
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isLight
                      ? machine.status === MachineStatus.RUNNING
                        ? 'bg-emerald-600'
                        : machine.status === MachineStatus.STOPPED
                          ? 'bg-rose-600'
                          : 'bg-amber-600'
                      : statusConfig.dot
                  }`}
                />
                {statusConfig.label}
              </span>

              {machine.loomType && (
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                    isLight
                      ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#49372B]'
                      : 'border-sky-400/30 bg-sky-400/10 text-sky-300'
                  }`}
                >
                  {machine.loomType === 'AIRJET' ? 'Airjet Loom' : machine.loomType === 'WATERJET' ? 'Waterjet Loom' : machine.loomType}
                </span>
              )}

              {!machine.isActive && (
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                    isLight
                      ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#8A786E]'
                      : 'border-slate-700 bg-slate-800 text-slate-400'
                  }`}
                >
                  Deactivated
                </span>
              )}
            </div>
            <p className={`text-sm font-medium ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>
              {machine.name}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canOperate && !machine.loadedBeamId && machine.status !== MachineStatus.MAINTENANCE && machine.isActive && (
              <button
                onClick={() => setLoadBeamOpen(true)}
                className={`inline-flex min-h-9 items-center gap-2 rounded-md border px-3.5 py-1 text-xs font-semibold transition-colors ${
                  isLight
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/20'
                } ${FOCUS}`}
              >
                <Disc size={14} />
                <span>Mount Beam</span>
              </button>
            )}

            {canOperate && machine.loadedBeamId && (
              <button
                onClick={() => setUnloadBeamOpen(true)}
                className={`inline-flex min-h-9 items-center gap-2 rounded-md border px-3.5 py-1 text-xs font-semibold transition-colors ${
                  isLight
                    ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                } ${FOCUS}`}
              >
                <Disc size={14} />
                <span>Unload Current Beam</span>
              </button>
            )}

            {canManage && (
              <button
                onClick={handleToggleActive}
                disabled={Boolean(machine.isActive && machine.loadedBeamId)}
                title={
                  machine.isActive && machine.loadedBeamId
                    ? 'Unload beam before deactivating machine'
                    : undefined
                }
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3 py-1 text-xs font-semibold transition-colors ${
                  machine.isActive
                    ? isLight
                      ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                      : 'border-slate-800 text-slate-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300'
                    : isLight
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'border-emerald-400/40 text-emerald-400 hover:bg-emerald-400/10'
                } ${machine.isActive && machine.loadedBeamId ? 'opacity-40 cursor-not-allowed' : ''} ${FOCUS}`}
              >
                <RotateCcw size={13} />
                <span>{machine.isActive ? 'Deactivate' : 'Reactivate'}</span>
              </button>
            )}
          </div>
        </div>

        {/* ── 4 Summary Cards (Swiss Style) ── */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* 1. Pick Per Inch (PPI) */}
          <div
            className={`rounded-lg border p-5 space-y-2 ${
              isLight ? 'border-[#E6E0D8] bg-white shadow-sm' : 'border-slate-800 bg-slate-900/50'
            }`}
          >
            <div className={`flex items-center justify-between ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
              <span className="text-[11px] font-medium uppercase tracking-[0.14em]" style={{ fontFamily: FONT_MONO }}>
                Configured PPI
              </span>
              <Gauge size={16} className={isLight ? 'text-[#49372B]' : 'text-emerald-400'} />
            </div>
            <div
              className={`text-3xl font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-50'}`}
              style={{ fontFamily: FONT_MONO }}
            >
              {machine.ppi}
            </div>
            <p className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>Picks per inch weave density</p>
          </div>

          {/* 2. RPM */}
          <div
            className={`rounded-lg border p-5 space-y-2 ${
              isLight ? 'border-[#E6E0D8] bg-white shadow-sm' : 'border-slate-800 bg-slate-900/50'
            }`}
          >
            <div className={`flex items-center justify-between ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
              <span className="text-[11px] font-medium uppercase tracking-[0.14em]" style={{ fontFamily: FONT_MONO }}>
                Operating RPM
              </span>
              <Gauge size={16} className={isLight ? 'text-[#92714F]' : 'text-sky-400'} />
            </div>
            <div
              className={`text-3xl font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-50'}`}
              style={{ fontFamily: FONT_MONO }}
            >
              {machine.rpm}
            </div>
            <p className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>Calibrated operating loom speed</p>
          </div>

          {/* 3. Efficiency */}
          <div
            className={`rounded-lg border p-5 space-y-2 ${
              isLight ? 'border-[#E6E0D8] bg-white shadow-sm' : 'border-slate-800 bg-slate-900/50'
            }`}
          >
            <div className={`flex items-center justify-between ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
              <span className="text-[11px] font-medium uppercase tracking-[0.14em]" style={{ fontFamily: FONT_MONO }}>
                Shift Efficiency
              </span>
              <Percent size={16} className={isLight ? 'text-[#B08D62]' : 'text-slate-400'} />
            </div>
            <div className={`text-sm font-semibold mt-2 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
              Production Linked
            </div>
            <p className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>Audited via Daily Production Sheets</p>
          </div>

          {/* 4. Loaded Beam */}
          <div
            className={`rounded-lg border p-5 space-y-2 ${
              isLight ? 'border-[#E6E0D8] bg-white shadow-sm' : 'border-slate-800 bg-slate-900/50'
            }`}
          >
            <div className={`flex items-center justify-between ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
              <span className="text-[11px] font-medium uppercase tracking-[0.14em]" style={{ fontFamily: FONT_MONO }}>
                Loaded Beam
              </span>
              <Disc
                size={16}
                className={
                  machine.loadedBeam
                    ? isLight
                      ? 'text-emerald-700'
                      : 'text-emerald-400'
                    : isLight
                      ? 'text-[#8A786E]'
                      : 'text-slate-500'
                }
              />
            </div>
            {machine.loadedBeam ? (
              <div>
                <div
                  className={`text-xl font-semibold ${isLight ? 'text-[#49372B]' : 'text-emerald-300'}`}
                  style={{ fontFamily: FONT_MONO }}
                >
                  {machine.loadedBeam.beamNumber}
                </div>
                <p className={`mt-1 text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`} style={{ fontFamily: FONT_MONO }}>
                  {machine.loadedBeam.remainingLengthMeters.toLocaleString()} m /{' '}
                  {machine.loadedBeam.originalLengthMeters.toLocaleString()} m
                </p>
              </div>
            ) : (
              <div className={`text-sm italic mt-2 ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                No beam mounted
              </div>
            )}
          </div>
        </div>

        {/* ── Detailed Information Sections ── */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Fabric Specifications */}
          <div
            className={`rounded-lg border p-5 space-y-4 ${
              isLight ? 'border-[#E6E0D8] bg-white shadow-sm' : 'border-slate-800 bg-slate-900/50'
            }`}
          >
            <h3 className={`text-sm font-semibold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
              <Layers size={16} className={isLight ? 'text-[#49372B]' : 'text-emerald-400'} />
              Assigned Fabric Quality
            </h3>

            {machine.fabric ? (
              <div className="space-y-3 text-xs">
                <div className={`flex items-center justify-between py-1.5 border-b ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800/60'}`}>
                  <span className={isLight ? 'text-[#8A786E]' : 'text-slate-400'}>Quality Name</span>
                  <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{machine.fabric.name}</span>
                </div>
                <div className={`flex items-center justify-between py-1.5 border-b ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800/60'}`}>
                  <span className={isLight ? 'text-[#8A786E]' : 'text-slate-400'}>Fabric Code</span>
                  <span
                    className={`rounded px-2 py-0.5 font-mono border ${
                      isLight
                        ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#49372B]'
                        : 'border-slate-700 bg-slate-800 text-emerald-300'
                    }`}
                  >
                    {machine.fabric.code}
                  </span>
                </div>
                <div className={`flex items-center justify-between py-1.5 border-b ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800/60'}`}>
                  <span className={isLight ? 'text-[#8A786E]' : 'text-slate-400'}>Standard PPI</span>
                  <span className={`font-mono ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{machine.fabric.ppi} PPI</span>
                </div>
                <div className={`flex items-center justify-between py-1.5 border-b ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800/60'}`}>
                  <span className={isLight ? 'text-[#8A786E]' : 'text-slate-400'}>Fabric Width (Panno)</span>
                  <span className={`font-mono ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{machine.fabric.panno}&quot;</span>
                </div>
                {machine.fabric.recommendedRpm && (
                  <div className="flex items-center justify-between py-1.5">
                    <span className={isLight ? 'text-[#8A786E]' : 'text-slate-400'}>Recommended RPM</span>
                    <span className={`font-mono ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{machine.fabric.recommendedRpm} RPM</span>
                  </div>
                )}
              </div>
            ) : (
              <p className={`text-xs italic ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>No fabric quality assigned to this loom.</p>
            )}
          </div>

          {/* Machine Metadata & Audit Info */}
          <div
            className={`rounded-lg border p-5 space-y-4 ${
              isLight ? 'border-[#E6E0D8] bg-white shadow-sm' : 'border-slate-800 bg-slate-900/50'
            }`}
          >
            <h3 className={`text-sm font-semibold flex items-center gap-2 ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>
              <Clock size={16} className={isLight ? 'text-[#92714F]' : 'text-emerald-400'} />
              Machine Metadata &amp; History
            </h3>

            <div className="space-y-3 text-xs">
              <div className={`flex items-center justify-between py-1.5 border-b ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800/60'}`}>
                <span className={isLight ? 'text-[#8A786E]' : 'text-slate-400'}>Registration Date</span>
                <span className={isLight ? 'text-[#30251F]' : 'text-slate-200'} style={{ fontFamily: FONT_MONO }}>
                  {new Date(machine.createdAt).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </span>
              </div>
              <div className={`flex items-center justify-between py-1.5 border-b ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800/60'}`}>
                <span className={isLight ? 'text-[#8A786E]' : 'text-slate-400'}>Last Modified</span>
                <span className={isLight ? 'text-[#30251F]' : 'text-slate-200'} style={{ fontFamily: FONT_MONO }}>
                  {new Date(machine.updatedAt).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </span>
              </div>
              <div className={`flex items-center justify-between py-1.5 border-b ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800/60'}`}>
                <span className={isLight ? 'text-[#8A786E]' : 'text-slate-400'}>Loom Status</span>
                <span
                  className={
                    machine.isActive
                      ? isLight
                        ? 'text-emerald-800 font-semibold'
                        : 'text-emerald-400 font-semibold'
                      : isLight
                        ? 'text-[#8A786E]'
                        : 'text-slate-500'
                  }
                >
                  {machine.isActive ? 'Active Loom' : 'Archived / Deactivated'}
                </span>
              </div>
              <div className="pt-2">
                <span className={`block mb-1 ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>Remarks / Godown Notes:</span>
                <p
                  className={`rounded-md border p-2.5 ${
                    isLight
                      ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#30251F]'
                      : 'border-slate-800 bg-slate-950/40 text-slate-300'
                  }`}
                >
                  {machine.notes || 'No remarks recorded.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <GlobalFooter className="mt-auto" />

      {/* ── Dialog Modals ── */}
      {editOpen && (
        <MachineFormDialog
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          onSubmit={handleEditSubmit}
          initialData={machine}
        />
      )}

      {statusOpen && (
        <MachineStatusDialog
          isOpen={statusOpen}
          onClose={() => setStatusOpen(false)}
          machine={machine}
          onSubmit={handleStatusSubmit}
        />
      )}

      {loadBeamOpen && (
        <MachineLoadBeamDialog
          isOpen={loadBeamOpen}
          onClose={() => setLoadBeamOpen(false)}
          machine={machine}
          onSubmit={handleLoadBeamSubmit}
        />
      )}

      {unloadBeamOpen && (
        <MachineUnloadBeamDialog
          isOpen={unloadBeamOpen}
          onClose={() => setUnloadBeamOpen(false)}
          machine={machine}
          onSubmit={handleUnloadBeamSubmit}
        />
      )}
    </div>
  );
};

export default MachineDetailPage;
