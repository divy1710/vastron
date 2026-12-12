import React, { useEffect, useState } from 'react';
import {
  Disc,
  Search,
  FileDown,
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  SlidersHorizontal,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { SizingService } from '../services/sizing.service';
import {
  exportPipeLedgerPDF,
  exportPipeLedgerExcel,
} from '../utils/sizing-export';
import type {
  PipeMovementLedgerEntry,
  PipeStatusResult,
  ActivePipesSummary,
  PipeMovementType,
} from '../types/sizing.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';

export const PipeMovementLedgerPage: React.FC = () => {
  const [movements, setMovements] = useState<PipeMovementLedgerEntry[]>([]);
  const [activePipes, setActivePipes] = useState<ActivePipesSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [error, setError] = useState<string | null>(null);

  // Search by pipe
  const [searchPipe, setSearchPipe] = useState('');
  const [pipeLookupResult, setPipeLookupResult] = useState<PipeStatusResult | null>(null);
  const [searchingPipe, setSearchingPipe] = useState(false);

  // Movement Filters
  const [typeFilter, setTypeFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const fetchLedger = async () => {
    setLoading(true);
    setError(null);
    try {
      const [movementsData, activeData] = await Promise.all([
        SizingService.getPipeMovements({
          movementType: typeFilter || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        }),
        SizingService.getActivePipesSummary(),
      ]);
      setMovements(movementsData);
      setActivePipes(activeData);
    } catch (err: any) {
      setError(err?.response?.data?.message || err.message || 'Failed to load pipe ledger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLedger();
  }, [typeFilter, fromDate, toDate]);

  const handlePipeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchPipe.trim()) {
      setPipeLookupResult(null);
      return;
    }

    setSearchingPipe(true);
    try {
      const res = await SizingService.getPipeStatus(searchPipe.trim());
      setPipeLookupResult(res);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to find pipe status');
    } finally {
      setSearchingPipe(false);
    }
  };

  const getMovementIcon = (type: PipeMovementType | string) => {
    switch (type) {
      case 'ISSUED':
        return <ArrowUpRight className="w-3.5 h-3.5 text-sky-400" />;
      case 'RETURNED':
        return <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" />;
      default:
        return <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />;
    }
  };

  const getMovementBadge = (type: PipeMovementType | string) => {
    switch (type) {
      case 'ISSUED':
        return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
      case 'RETURNED':
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
      default:
        return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Disc className="w-6 h-6 text-indigo-400" />
            Pipe Movement Ledger & Balances
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Complete transaction ledger for every empty pipe issued, returned, and held by sizing parties.
            {activePipes && (
              <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                {activePipes.totalPipesWithParties} pipes currently with parties
              </span>
            )}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => exportPipeLedgerPDF(movements)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors"
          >
            <FileDown className="w-3.5 h-3.5 text-emerald-400" />
            Export PDF
          </button>
          <button
            onClick={() => exportPipeLedgerExcel(movements)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors"
          >
            <FileDown className="w-3.5 h-3.5 text-indigo-400" />
            Export Excel
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-900/30 border border-red-700/50 text-red-200 text-sm">
          {error}
        </div>
      )}

      {/* Individual Pipe Status Lookup Box */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
          <Search className="w-4 h-4 text-sky-400" />
          Lookup Individual Pipe Status
        </h2>

        <form onSubmit={handlePipeSearch} className="flex gap-2 max-w-md">
          <input
            type="text"
            placeholder="Enter Pipe Number (e.g. 40, 41, 2)..."
            value={searchPipe}
            onChange={(e) => setSearchPipe(e.target.value)}
            className="flex-1 px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-md text-xs text-white placeholder-slate-400 font-mono focus:outline-none focus:ring-1 focus:ring-sky-400"
          />
          <button
            type="submit"
            disabled={searchingPipe}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-md transition-colors disabled:opacity-50"
          >
            {searchingPipe ? 'Searching...' : 'Search Pipe'}
          </button>
          {pipeLookupResult && (
            <button
              type="button"
              onClick={() => {
                setPipeLookupResult(null);
                setSearchPipe('');
              }}
              className="px-2 py-1.5 text-xs text-slate-400 hover:text-white"
            >
              Clear
            </button>
          )}
        </form>

        {/* Pipe Status Display */}
        {pipeLookupResult && (
          <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-3 mt-3 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-mono font-bold text-white">
                  Pipe #{pipeLookupResult.pipeNumber}
                </span>
                {!pipeLookupResult.isCurrentlyWithParty ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Available at Factory
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Currently with Sizing Party
                  </span>
                )}
              </div>

              {pipeLookupResult.currentParty && (
                <div className="text-xs text-slate-400">
                  Issued on: {formatDateDDMMYY(pipeLookupResult.currentParty.issuedDate)} (
                  {pipeLookupResult.currentParty.daysOut ?? 0} days out)
                </div>
              )}
            </div>

            {pipeLookupResult.isCurrentlyWithParty && pipeLookupResult.currentParty ? (
              <div className="text-xs text-slate-300">
                Held by <span className="font-semibold text-white">{pipeLookupResult.currentParty.partyName}</span>{' '}
                under Order <span className="font-mono text-indigo-400">{pipeLookupResult.currentParty.orderNumber}</span>
                {pipeLookupResult.currentParty.tempoNumber && (
                  <span> (Tempo: {pipeLookupResult.currentParty.tempoNumber})</span>
                )}
              </div>
            ) : (
              <div className="text-xs text-emerald-400">
                Pipe is at factory and available for new sizing orders.
              </div>
            )}

            {/* Pipe Audit History */}
            {((pipeLookupResult.movements && pipeLookupResult.movements.length > 0) ||
              (pipeLookupResult.history && pipeLookupResult.history.length > 0)) && (
              <div className="pt-2">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                  Movement History ({pipeLookupResult.totalMovements ?? (pipeLookupResult.movements || pipeLookupResult.history || []).length} records):
                </span>
                <div className="divide-y divide-slate-800 text-[11px]">
                  {(pipeLookupResult.movements || pipeLookupResult.history || []).map((h: any, i: number) => (
                    <div key={i} className="py-1.5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {getMovementIcon(h.movementType)}
                        <span className="font-semibold text-white">{h.movementType}</span>
                        <span className="text-slate-400">
                          {formatDateDDMMYY(h.movementDate)}
                        </span>
                        <span className="text-slate-300">
                          Party:{' '}
                          {typeof h.partyId === 'object' && h.partyId !== null
                            ? (h.partyId as any).name
                            : String(h.partyName || h.partyId)}
                        </span>
                      </div>
                      <div className="text-slate-400 font-mono">
                        {h.tempoNumber ? `Tempo: ${h.tempoNumber}` : ''}{' '}
                        {h.challanNumber ? `• Challan: ${h.challanNumber}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Movement Ledger Table */}
      <div className="rounded-xl bg-slate-900/90 border border-slate-800 overflow-hidden shadow-sm space-y-3 p-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-400" />
            All Pipe Movement Transactions ({movements.length})
          </h2>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full sm:w-auto bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-md px-2.5 py-2 sm:py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-400"
            >
              <option value="">All Movement Types</option>
              <option value="ISSUED">ISSUED (To Party)</option>
              <option value="RETURNED">RETURNED (To Factory)</option>
              <option value="ADJUSTED">ADJUSTED</option>
            </select>

            <div className="grid grid-cols-[1fr_auto_1fr] sm:flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full sm:w-auto min-w-0 bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-md px-2 py-2 sm:py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-400"
              />
              <span className="text-slate-500 text-xs text-center">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full sm:w-auto min-w-0 bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-md px-2 py-2 sm:py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-400"
              />
            </div>
            <ViewModeToggle mode={viewMode} onChange={setViewMode} className="w-full sm:w-auto justify-center" />
          </div>
        </div>

        {viewMode === 'card' ? (
          loading ? (
            <div className="p-8 text-center text-slate-400 text-xs">Loading pipe movement ledger...</div>
          ) : !Array.isArray(movements) || movements.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">No pipe movements found matching criteria.</div>
          ) : (
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {movements.map((m) => {
                const partyName =
                  typeof m.partyId === 'object' && m.partyId !== null
                    ? (m.partyId as any).name
                    : String(m.partyId || '—');
                const orderNum =
                  typeof m.orderId === 'object' && m.orderId !== null
                    ? (m.orderId as any).orderNumber
                    : String(m.orderId || '—');
                return (
                  <div
                    key={m._id}
                    className="rounded-xl bg-slate-950/60 border border-slate-800 p-4 space-y-2.5 hover:border-slate-700 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono font-bold text-sm text-white">Pipe #{m.pipeNumber}</div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {partyName} · {formatDateDDMMYY(m.movementDate)}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${getMovementBadge(
                          m.movementType,
                        )}`}
                      >
                        {getMovementIcon(m.movementType)}
                        {m.movementType}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-xs font-mono">
                      <div>
                        <span className="block text-[10px] font-sans uppercase text-slate-500">Order #</span>
                        <span className="text-indigo-400">{orderNum}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-sans uppercase text-slate-500">Challan #</span>
                        <span className="text-slate-300">{m.challanNumber || '—'}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-sans uppercase text-slate-500">Tempo #</span>
                        <span className="text-slate-300 uppercase">{m.tempoNumber || '—'}</span>
                      </div>
                    </div>
                    {m.remarks && <p className="text-[11px] text-slate-400 italic">{m.remarks}</p>}
                  </div>
                );
              })}
            </div>
          )
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-200">
            <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider text-[11px] border-b border-slate-800 font-semibold">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Pipe #</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Sizing Company</th>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Tempo #</th>
                <th className="px-4 py-3">Challan #</th>
                <th className="px-4 py-3">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    Loading pipe movement ledger...
                  </td>
                </tr>
              ) : !Array.isArray(movements) || movements.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    No pipe movements found matching criteria.
                  </td>
                </tr>
              ) : (
                movements.map((m) => {
                  const partyName =
                    typeof m.partyId === 'object' && m.partyId !== null
                      ? (m.partyId as any).name
                      : String(m.partyId || '—');
                  const orderNum =
                    typeof m.orderId === 'object' && m.orderId !== null
                      ? (m.orderId as any).orderNumber
                      : String(m.orderId || '—');

                  return (
                    <tr key={m._id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap">
                        {formatDateDDMMYY(m.movementDate)}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-white">
                        #{m.pipeNumber}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${getMovementBadge(
                            m.movementType,
                          )}`}
                        >
                          {getMovementIcon(m.movementType)}
                          {m.movementType}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-200">{partyName}</td>
                      <td className="px-4 py-3 font-mono text-indigo-400">{orderNum}</td>
                      <td className="px-4 py-3 font-mono text-slate-300 uppercase">{m.tempoNumber || '—'}</td>
                      <td className="px-4 py-3 font-mono text-slate-300">{m.challanNumber || '—'}</td>
                      <td className="px-4 py-3 text-slate-400 text-[11px]">{m.remarks || '—'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        )}
      </div>
    </div>
  );
};

export default PipeMovementLedgerPage;
