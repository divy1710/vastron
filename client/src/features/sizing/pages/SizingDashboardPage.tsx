import React, { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Truck,
  PackageCheck,
  Disc,
  Clock,
  ArrowRight,
  TrendingUp,
  RefreshCw,
  Filter,
  Building2,
  ChevronDown,
  Search,
  X,
  Check,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';
import { SizingService } from '../services/sizing.service';
import type { SizingDashboardStats, SizingParty } from '../types/sizing.types';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { formatDateDDMMYY } from '@/utils/dateFormat';

export const SizingDashboardPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';

  const [stats, setStats] = useState<SizingDashboardStats | null>(null);
  const [parties, setParties] = useState<SizingParty[]>([]);
  const [selectedPartyId, setSelectedPartyId] = useState<string>('');
  const [partySearchTerm, setPartySearchTerm] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchParties = async () => {
    try {
      const data = await SizingService.getParties();
      setParties(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load sizing parties:', err);
    }
  };

  const fetchStats = async (partyId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await SizingService.getDashboardStats(partyId || undefined);
      setStats(data);
    } catch (err: any) {
      setError(err?.response?.data?.message || err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParties();
  }, []);

  useEffect(() => {
    fetchStats(selectedPartyId);
  }, [selectedPartyId]);

  const handlePartySelect = (partyId: string) => {
    setSelectedPartyId(partyId);
    setIsDropdownOpen(false);
    setPartySearchTerm('');
  };

  const handleResetFilter = () => {
    setSelectedPartyId('');
    setIsDropdownOpen(false);
    setPartySearchTerm('');
  };

  const selectedParty = parties.find((p) => p._id === selectedPartyId);
  const selectedPartyDisplayName = selectedParty ? selectedParty.name : 'All Sizing Parties';

  const filteredParties = parties.filter((p) =>
    p.name.toLowerCase().includes(partySearchTerm.trim().toLowerCase()) ||
    (p.gstNumber && p.gstNumber.toLowerCase().includes(partySearchTerm.trim().toLowerCase())),
  );

  const isPartyEmpty =
    Boolean(selectedPartyId) &&
    !loading &&
    stats?.totalSizingOrders === 0 &&
    stats?.pipesCurrentlyWithParties === 0 &&
    (!stats?.recentPickups || stats.recentPickups.length === 0) &&
    (!stats?.recentDeliveries || stats.recentDeliveries.length === 0);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-indigo-400" />
            {t('sizing.title')}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {t('sizing.subtitle')}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => fetchStats(selectedPartyId)}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors border border-slate-700"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? 'animate-spin' : ''}`} />
            <span className="truncate">{t('common.refresh')}</span>
          </button>
          <Link
            to="/sizing/orders"
            className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-md shadow-sm transition-colors"
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t('sizing.createOrder')}</span>
          </Link>
          <Link
            to="/sizing/pickups"
            className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors"
          >
            <Truck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">{t('sizing.emptyPipePickup')}</span>
          </Link>
          <Link
            to="/sizing/deliveries"
            className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors"
          >
            <PackageCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{t('sizing.sizedBeamDelivery')}</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-900/30 border border-red-700/50 text-red-200 text-sm">
          {error}
        </div>
      )}

      {/* Sizing Party Filter Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 sm:p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 shrink-0">
            <Filter className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
              Filter by Sizing Party
            </span>
            <div className="text-xs text-slate-300 font-medium mt-0.5">
              {selectedPartyId ? (
                <span className="flex items-center gap-1.5 text-white font-semibold flex-wrap">
                  Filtering by: <span className="text-indigo-400">{selectedPartyDisplayName}</span>
                </span>
              ) : (
                'Showing combined statistics for all sizing companies'
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 relative w-full md:w-auto" ref={dropdownRef}>
          {/* Dropdown Button */}
          <div className="relative w-full md:w-72">
            <button
              type="button"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-750 border border-slate-700 rounded-lg text-xs text-white font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-colors shadow-sm"
            >
              <span className="flex items-center gap-2 truncate">
                <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{selectedPartyDisplayName}</span>
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
                  isDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* Dropdown Menu */}
            {isDropdownOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-full sm:w-80 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-50 overflow-hidden flex flex-col max-h-80">
                {/* Search Box inside Dropdown */}
                <div className="p-2.5 border-b border-slate-800 bg-slate-950/70 sticky top-0">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      autoFocus
                      placeholder="Search sizing party..."
                      value={partySearchTerm}
                      onChange={(e) => setPartySearchTerm(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 bg-slate-800 border border-slate-700 rounded-md text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    {partySearchTerm && (
                      <button
                        type="button"
                        onClick={() => setPartySearchTerm('')}
                        className="absolute right-2.5 top-2 text-slate-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Options List */}
                <div className="overflow-y-auto divide-y divide-slate-800/40 py-1">
                  {/* All Sizing Parties option */}
                  <button
                    type="button"
                    onClick={() => handlePartySelect('')}
                    className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between hover:bg-slate-800 transition-colors ${
                      selectedPartyId === ''
                        ? 'bg-indigo-600/15 text-indigo-300 font-semibold'
                        : 'text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-slate-400" />
                      <span>All Sizing Parties (Combined)</span>
                    </div>
                    {selectedPartyId === '' && <Check className="w-3.5 h-3.5 text-indigo-400" />}
                  </button>

                  {/* Dynamic parties */}
                  {filteredParties.length === 0 ? (
                    <div className="py-4 text-center text-xs text-slate-500">
                      No sizing parties match "{partySearchTerm}"
                    </div>
                  ) : (
                    filteredParties.map((party) => {
                      const isSelected = selectedPartyId === party._id;
                      return (
                        <button
                          key={party._id}
                          type="button"
                          onClick={() => handlePartySelect(party._id)}
                          className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between hover:bg-slate-800 transition-colors ${
                            isSelected
                              ? 'bg-indigo-600/15 text-indigo-300 font-semibold'
                              : 'text-slate-200'
                          }`}
                        >
                          <div className="flex flex-col min-w-0 pr-2">
                            <span className="font-medium text-white truncate">{party.name}</span>
                            {party.gstNumber && (
                              <span className="text-[10px] text-slate-400 font-mono">
                                GST: {party.gstNumber}
                              </span>
                            )}
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Reset button */}
          {selectedPartyId && (
            <button
              type="button"
              onClick={handleResetFilter}
              title="Reset filter to All Sizing Parties"
              className="inline-flex items-center gap-1 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 rounded-lg text-xs font-medium transition-colors shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Empty State when selected party has no activity */}
      {isPartyEmpty && (
        <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 shrink-0">
              <AlertCircle className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-semibold text-white">
                No Transactions Found for {selectedPartyDisplayName}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                This sizing company has no active sizing orders, empty pipe pickups, or beam deliveries.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/sizing/orders"
              className="px-3 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition-colors"
            >
              + Create Sizing Order
            </Link>
            <button
              type="button"
              onClick={handleResetFilter}
              className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 transition-colors border border-slate-700"
            >
              Show All Parties
            </button>
          </div>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Active Orders */}
        <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 relative overflow-hidden shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Active Sizing Orders</span>
            <FileText className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">
              {loading ? '—' : stats?.activeOrders ?? 0}
            </span>
            <span className="text-xs text-slate-400">
              / {loading ? '—' : stats?.totalSizingOrders ?? 0} total
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-400">
            {selectedPartyId ? `Active orders with ${selectedPartyDisplayName}` : 'Orders in progress across external parties'}
          </div>
        </div>

        {/* Beams Pending Delivery */}
        <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 relative overflow-hidden shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Beams Pending Delivery</span>
            <PackageCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-400">
              {loading ? '—' : stats?.totalBeamsPending ?? 0}
            </span>
            <span className="text-xs text-slate-400">
              of {loading ? '—' : stats?.totalBeamsOrdered ?? 0} ordered
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-400 flex items-center justify-between">
            <span>Delivered: {loading ? '—' : stats?.totalBeamsReceived ?? 0}</span>
          </div>
        </div>

        {/* Pipes With Sizing Parties */}
        <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 relative overflow-hidden shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Pipes With Sizing Parties</span>
            <Disc className="w-4 h-4 text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-amber-400">
              {loading ? '—' : stats?.pipesCurrentlyWithParties ?? 0}
            </span>
            <span className="text-xs text-slate-400">pipes outside</span>
          </div>
          <div className="mt-3 text-xs text-slate-400">
            {selectedPartyId ? `Empty pipes held by ${selectedPartyDisplayName}` : 'Empty pipes issued and not yet returned'}
          </div>
        </div>

        {/* Pipes Pending Pickup */}
        <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 relative overflow-hidden shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Pipes Pending Pickup</span>
            <Truck className="w-4 h-4 text-sky-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-sky-400">
              {loading ? '—' : stats?.emptyPipesPendingPickup ?? 0}
            </span>
            <span className="text-xs text-slate-400">pipes awaiting tempo</span>
          </div>
          <div className="mt-3 text-xs text-slate-400">
            Ordered pipes not yet collected by party
          </div>
        </div>
      </div>

      {/* Sizing Company Pipe Breakdown */}
      <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Disc className="w-4 h-4 text-amber-400" />
              Pipes Outstanding by Sizing Party
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {selectedPartyId
                ? `Outstanding pipe count and pipe numbers currently with ${selectedPartyDisplayName}.`
                : 'Exact count and pipe numbers currently held by each sizing company.'}
            </p>
          </div>
          <Link
            to="/sizing/pipe-ledger"
            className="text-xs font-medium text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1"
          >
            View Pipe Ledger <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-400">Loading party breakdown...</div>
        ) : !stats?.partyPipesBreakdown || stats.partyPipesBreakdown.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400 bg-slate-950/40 rounded-lg border border-dashed border-slate-800">
            No pipes currently held by external sizing parties. All pipes are at factory.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {stats.partyPipesBreakdown.map((party) => (
              <div
                key={party.partyId}
                className="p-3.5 rounded-lg bg-slate-800/70 border border-slate-700/60 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-100">{party.partyName}</span>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-[6px] text-xs font-semibold border transition-all duration-150 ${
                        party.count > 0
                          ? 'bg-[#49372B] text-white border-[#92714F] hover:border-[#B08D62] hover:brightness-110 shadow-xs'
                          : isLight
                            ? 'bg-[#F2EFEB] text-[#92714F] border-[#E6E0D8]'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                      }`}
                    >
                      {t('sizing.pipesCountBadge', { count: party.count })}
                    </span>
                  </div>
                  <div className="mt-2.5">
                    <span className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
                      Pipe Numbers:
                    </span>
                    {party.pipes && party.pipes.length > 0 ? (
                      <div className="flex flex-wrap gap-1 mt-1 max-h-20 overflow-y-auto scrollbar-thin">
                        {party.pipes.map((pipe) => (
                          <span
                            key={pipe}
                            className="px-1.5 py-0.5 bg-slate-900 border border-slate-700 rounded text-[11px] font-mono text-slate-200"
                          >
                            #{pipe}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 italic mt-1">
                        No pipes currently held by this party
                      </div>
                    )}
                  </div>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-700/50 flex justify-end">
                  <Link
                    to={`/sizing/parties`}
                    className="text-[11px] text-indigo-300 hover:text-indigo-200 inline-flex items-center gap-1"
                  >
                    Manage Party <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recent Pickups */}
        <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Truck className="w-4 h-4 text-sky-400" />
              Recent Empty Pipe Pickups
              {selectedPartyId && (
                <span className="text-[10px] text-slate-400 font-normal">({selectedPartyDisplayName})</span>
              )}
            </h3>
            <Link
              to="/sizing/pickups"
              className="text-xs text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1"
            >
              All Pickups <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {loading ? (
            <div className="py-6 text-center text-xs text-slate-400">Loading pickups...</div>
          ) : !stats?.recentPickups || stats.recentPickups.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 bg-slate-950/40 rounded-lg border border-dashed border-slate-800">
              No pickups recorded {selectedPartyId ? `for ${selectedPartyDisplayName}` : 'yet'}
            </div>
          ) : (
            <div className="divide-y divide-slate-800">
              {stats.recentPickups.map((pickup) => (
                <div key={pickup._id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-200">
                      Challan: {pickup.challanNumber} • Tempo: {pickup.tempoNumber}
                    </div>
                    <div className="text-slate-400 text-[11px] mt-0.5 flex items-center gap-2 flex-wrap">
                      <Clock className="w-3 h-3" />
                      {formatDateDDMMYY(pickup.pickupDate)}
                      <span>•</span>
                      <span>Pipes: {pickup.pipeNumbers?.join(', ')}</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 font-semibold border border-sky-500/30">
                    +{pickup.numberOfPipes} pipes
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Deliveries */}
        <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-emerald-400" />
              Recent Sized Beam Deliveries
              {selectedPartyId && (
                <span className="text-[10px] text-slate-400 font-normal">({selectedPartyDisplayName})</span>
              )}
            </h3>
            <Link
              to="/sizing/deliveries"
              className="text-xs text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1"
            >
              All Deliveries <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {loading ? (
            <div className="py-6 text-center text-xs text-slate-400">Loading deliveries...</div>
          ) : !stats?.recentDeliveries || stats.recentDeliveries.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 bg-slate-950/40 rounded-lg border border-dashed border-slate-800">
              No deliveries received {selectedPartyId ? `from ${selectedPartyDisplayName}` : 'yet'}
            </div>
          ) : (
            <div className="divide-y divide-slate-800">
              {stats.recentDeliveries.map((del) => (
                <div key={del._id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-200">
                      Challan: {del.deliveryChallanNumber} • Tempo: {del.tempoNumber}
                    </div>
                    <div className="text-slate-400 text-[11px] mt-0.5 flex items-center gap-2 flex-wrap">
                      <Clock className="w-3 h-3" />
                      {formatDateDDMMYY(del.deliveryDate)}
                      {del.lengthReceivedMeters ? (
                        <>
                          <span>•</span>
                          <span>{del.lengthReceivedMeters.toLocaleString()} m</span>
                        </>
                      ) : null}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold border border-emerald-500/30">
                      {del.numberOfBeamsDelivered} beams
                    </span>
                    {del.numberOfPipesReturned > 0 && (
                      <div className="text-[10px] text-amber-300 mt-1">
                        -{del.numberOfPipesReturned} pipes returned
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SizingDashboardPage;
