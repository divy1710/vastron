import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Send,
  Inbox,
  Disc,
  Scale,
  Users,
  Clock,
  RefreshCw,
  ArrowUpRight,
  RotateCcw,
  Download,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useLanguage } from '@/context/LanguageContext';
import { TfoService } from '../services/tfo.service';
import { exportSingleDeliveryPDF, exportSingleReceiptPDF } from '../utils/tfo-export';
import type { TFODashboardStats, TFOParty } from '../types/tfo.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';

export const TfoDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { t, formatNumber } = useLanguage();
  const navigate = useNavigate();
  const [stats, setStats] = useState<TFODashboardStats | null>(null);
  const [parties, setParties] = useState<TFOParty[]>([]);
  const [selectedPartyId, setSelectedPartyId] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [downloadingDeliveryId, setDownloadingDeliveryId] = useState<string | null>(null);
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<string | null>(null);

  const handleDownloadDeliveryPdf = async (delivery: any) => {
    try {
      setDownloadingDeliveryId(delivery._id);
      const fullDelivery = await TfoService.getDeliveryById(delivery._id);
      exportSingleDeliveryPDF(fullDelivery, user?.factoryName || 'Textile Management Unit');
      toast.success(`Delivery Challan ${delivery.deliveryNumber} PDF downloaded`);
    } catch (err: any) {
      exportSingleDeliveryPDF(delivery, user?.factoryName || 'Textile Management Unit');
      toast.success(`Delivery Challan ${delivery.deliveryNumber} PDF downloaded`);
    } finally {
      setDownloadingDeliveryId(null);
    }
  };

  const handleDownloadReceiptPdf = async (receipt: any) => {
    try {
      setDownloadingReceiptId(receipt._id);
      const fullReceipt = await TfoService.getReceiptById(receipt._id);
      exportSingleReceiptPDF(fullReceipt, user?.factoryName || 'Textile Management Unit');
      toast.success(`Receipt ${receipt.receiptNumber} PDF downloaded`);
    } catch (err: any) {
      exportSingleReceiptPDF(receipt, user?.factoryName || 'Textile Management Unit');
      toast.success(`Receipt ${receipt.receiptNumber} PDF downloaded`);
    } finally {
      setDownloadingReceiptId(null);
    }
  };

  const fetchStats = async () => {
    try {
      setLoading(true);
      const [statsData, partiesData] = await Promise.all([
        TfoService.getDashboardStats({
          partyId: selectedPartyId || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        }),
        TfoService.getParties({ activeOnly: true }),
      ]);
      setStats(statsData);
      setParties(partiesData);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load dashboard metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [selectedPartyId, startDate, endDate]);

  return (
    <div className="space-y-6">
      {/* Top Banner & Filters */}
      <div className="bg-slate-900/80 p-4 sm:p-5 rounded-xl border border-slate-800 backdrop-blur-sm space-y-4">
        {/* Row 1: Title & Primary Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-white tracking-tight">
                {t('tfo.title')}
              </h2>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-cyan-500/15 text-cyan-400 px-2.5 py-0.5 rounded-full border border-cyan-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                Live Balances
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {t('tfo.subtitle')}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2.5 w-full sm:w-auto shrink-0">
            <button
              onClick={() => navigate('/tfo/deliveries')}
              className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/80 rounded-lg text-xs font-semibold transition-colors shadow-xs"
            >
              <Send className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">{t('tfo.deliveryChallan')}</span>
            </button>
            <button
              onClick={() => navigate('/tfo/receipts')}
              className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition-colors shadow-sm shadow-emerald-600/20"
            >
              <Inbox className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t('tfo.receiptChallan')}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Filter Toolbar */}
        <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 flex-1 w-full sm:w-auto">
            <select
              value={selectedPartyId}
              onChange={(e) => setSelectedPartyId(e.target.value)}
              className="w-full sm:w-auto bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 sm:min-w-[190px] focus:ring-1 focus:ring-cyan-500 focus:outline-none"
            >
              <option value="">{t('common.all')} {t('tfo.partyName')}</option>
              {parties.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-[1fr_auto_1fr] sm:flex items-center gap-1.5 sm:gap-2 bg-slate-950/50 border border-slate-800 rounded-lg px-2.5 py-1 w-full sm:w-auto">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full sm:w-auto min-w-0 bg-transparent text-slate-200 text-xs py-1 focus:outline-none"
                title="Start Date"
              />
              <span className="text-slate-500 text-xs font-medium px-1 text-center">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full sm:w-auto min-w-0 bg-transparent text-slate-200 text-xs py-1 focus:outline-none"
                title="End Date"
              />
            </div>
          </div>

          <button
            onClick={() => {
              setSelectedPartyId('');
              setStartDate('');
              setEndDate('');
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/70 text-xs font-medium transition-colors shrink-0"
            title={t('common.reset')}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t('common.reset')}</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Outstanding Yarn */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-sm relative overflow-hidden group hover:border-cyan-500/40 transition-all">
          <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/5 rounded-full blur-xl group-hover:bg-cyan-500/10 transition-all" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">{t('tfo.pendingYarnWeight')}</span>
            <span className="p-2 bg-cyan-500/10 rounded-lg text-cyan-400">
              <Scale className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-white tracking-tight">
              {Number(stats?.outstandingYarnWeightKg || 0).toLocaleString('en-IN')}{' '}
              <span className="text-sm font-normal text-slate-400">KG</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
              <span>Given: {Number(stats?.totalDeliveredWeightKg || 0).toLocaleString('en-IN')} KG</span>
              <span className="text-emerald-400">
                Rec: {Number(stats?.totalReceivedWeightKg || 0).toLocaleString('en-IN')} KG
              </span>
            </div>
            <div className="mt-1.5 pt-1.5 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
              <span className="text-slate-400">With Shortage:</span>
              <span className="text-amber-300 font-bold font-mono">
                {(stats?.outstandingWithShortageKg ?? stats?.outstandingYarnWeightKg ?? 0).toLocaleString('en-IN')} KG
              </span>
            </div>
          </div>
        </div>

        {/* Filled Rolls in Factory */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-sm relative overflow-hidden group hover:border-cyan-500/40 transition-all">
          <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/5 rounded-full blur-xl group-hover:bg-cyan-500/10 transition-all" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">{t('tfo.finishedRolls')}</span>
            <span className="p-2 bg-cyan-500/10 rounded-lg text-cyan-400">
              <Disc className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-white tracking-tight">
              {stats ? formatNumber(stats.filledRollsRemaining ?? 0) : '0'}{' '}
              <span className="text-sm font-normal text-slate-400">Rolls</span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
              <span>Recd: {formatNumber(Number(stats?.totalFinishedRolls || 0))}</span>
              <span>•</span>
              <span className="text-emerald-400">
                Consumed: {formatNumber(stats?.filledRollsConsumed ?? 0)}
              </span>
            </div>
          </div>
        </div>

        {/* Empty Rolls Pending Return */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-sm relative overflow-hidden group hover:border-amber-500/40 transition-all">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-xl group-hover:bg-amber-500/10 transition-all" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">{t('tfo.pendingEmptyRolls')}</span>
            <span className="p-2 bg-amber-500/10 rounded-lg text-amber-400">
              <RotateCcw className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-amber-400 tracking-tight">
              {stats ? (stats.emptyRollsPendingReturn ?? stats.outstandingEmptyRolls ?? 0).toLocaleString('en-IN') : '0'}{' '}
              <span className="text-sm font-normal text-slate-400">Rolls</span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
              <span>Gen: {(stats?.emptyRollsGenerated ?? stats?.filledRollsConsumed ?? 0).toLocaleString('en-IN')}</span>
              <span>•</span>
              <span className="text-blue-400">
                Ret: {(stats?.emptyRollsReturned ?? stats?.totalRollsReturned ?? 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* Deliveries Status */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-sm relative overflow-hidden group hover:border-purple-500/40 transition-all">
          <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-full blur-xl group-hover:bg-purple-500/10 transition-all" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Delivery Status</span>
            <span className="p-2 bg-purple-500/10 rounded-lg text-purple-400">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-white tracking-tight">
              {stats?.totalDeliveriesCount || 0}{' '}
              <span className="text-sm font-normal text-slate-400">Total</span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs">
              <span className="text-amber-400 font-medium">
                {stats?.deliveryStatusCounts.open || 0} Open
              </span>
              <span>•</span>
              <span className="text-cyan-400 font-medium">
                {stats?.deliveryStatusCounts.partiallyReceived || 0} Partial
              </span>
              <span>•</span>
              <span className="text-slate-400">
                {stats?.deliveryStatusCounts.closed || 0} Closed
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Party-wise Outstanding Balances Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-cyan-400" />
              <span>Party-Wise Outstanding Balances</span>
            </h3>
            <p className="text-xs text-slate-400">
              Active TFO job workers with yarn and roll balances
            </p>
          </div>
          <button
            onClick={() => navigate('/tfo/balances')}
            className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-medium transition-colors"
          >
            <span>View Detailed Stock</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800 uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-4 py-3">Party Name</th>
                <th className="px-4 py-3 text-right">Delivered</th>
                <th className="px-4 py-3 text-right">Received</th>
                <th className="px-4 py-3 text-center">Shortage %</th>
                <th className="px-4 py-3 text-right text-cyan-400">Without Shortage</th>
                <th className="px-4 py-3 text-right text-amber-300">With Shortage</th>
                <th className="px-4 py-3 text-right text-cyan-300">Rolls Recd</th>
                <th className="px-4 py-3 text-right text-blue-400">Rolls Retd</th>
                <th className="px-4 py-3 text-right text-amber-400">Pending Rolls</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={11} className="text-center py-8 text-slate-500">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
                    Loading balances...
                  </td>
                </tr>
              ) : !stats || stats.partyBalances.length === 0 ? (
                <tr>
                  <td colSpan={11} className="text-center py-8 text-slate-500">
                    No active job work transactions found.
                  </td>
                </tr>
              ) : (
                stats.partyBalances.map((pb) => (
                  <tr key={pb.partyId} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">{pb.partyName}</div>
                      {pb.phone && <div className="text-[11px] text-slate-500">{pb.phone}</div>}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-300 font-mono">
                      {Number(pb.deliveredWeightKg || 0).toLocaleString('en-IN')} KG
                    </td>
                    <td className="px-4 py-3 text-right text-emerald-400 font-medium font-mono">
                      {Number(pb.receivedWeightKg || 0).toLocaleString('en-IN')} KG
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                        {pb.shortagePercentage !== undefined ? `${pb.shortagePercentage}%` : '0%'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-cyan-400 font-mono">
                      {Number(pb.pendingWithoutShortageKg ?? pb.pendingWeightKg ?? 0).toLocaleString('en-IN')} KG
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-amber-300 font-mono">
                      {Number(pb.pendingWithShortageKg ?? pb.pendingWeightKg ?? 0).toLocaleString('en-IN')} KG
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-cyan-300">
                      {(pb.filledRollsReceived ?? pb.finishedRolls ?? 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-blue-400">
                      {(pb.emptyRollsReturned ?? pb.rollsReturned ?? 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-amber-400">
                      {(pb.emptyRollsPendingReturn ?? pb.pendingRolls ?? 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {pb.openDeliveries > 0 ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          {pb.openDeliveries} Open
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          Settled
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => navigate(`/tfo/parties?partyId=${pb.partyId}`)}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-cyan-400 hover:text-cyan-300 rounded text-xs transition-colors"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Deliveries & Receipts 2-Column Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Deliveries */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-800">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Send className="w-4 h-4 text-cyan-400" />
              <span>Recent Deliveries</span>
            </h3>
            <button
              onClick={() => navigate('/tfo/deliveries')}
              className="text-xs text-cyan-400 hover:text-cyan-300"
            >
              View All
            </button>
          </div>

          <div className="space-y-2.5">
            {!stats || stats.recentDeliveries.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No recent deliveries recorded</p>
            ) : (
              stats.recentDeliveries.map((d: any) => (
                <div
                  key={d._id}
                  className="p-3 bg-slate-950/60 rounded-lg border border-slate-800/60 flex items-center justify-between text-xs hover:border-slate-700 transition-colors"
                >
                  <div>
                    <div className="font-semibold text-white flex items-center gap-2">
                      <span>{d.deliveryNumber}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                          d.status === 'CLOSED'
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : d.status === 'PARTIALLY_RECEIVED'
                              ? 'bg-cyan-500/20 text-cyan-400'
                              : 'bg-amber-500/20 text-amber-400'
                        }`}
                      >
                        {d.status}
                      </span>
                    </div>
                    <div className="text-slate-400 text-[11px] mt-0.5">
                      {d.partyId?.name || 'Party'} • {formatDateDDMMYY(d.deliveryDate)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="font-bold text-cyan-400">{d.totalWeightKg} KG</div>
                      <div className="text-[11px] text-slate-400">{d.emptyRollsGiven} Rolls</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadDeliveryPdf(d)}
                      disabled={downloadingDeliveryId === d._id}
                      className="p-1.5 bg-slate-800 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-400 border border-slate-700 rounded transition-colors"
                      title="Download Delivery Challan PDF"
                    >
                      {downloadingDeliveryId === d._id ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                      ) : (
                        <Download className="w-3.5 h-3.5 text-cyan-400" />
                      )}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Receipts */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-800">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Inbox className="w-4 h-4 text-emerald-400" />
              <span>Recent Finished Receipts</span>
            </h3>
            <button
              onClick={() => navigate('/tfo/receipts')}
              className="text-xs text-emerald-400 hover:text-emerald-300"
            >
              View All
            </button>
          </div>

          <div className="space-y-2.5">
            {!stats || stats.recentReceipts.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No recent receipts recorded</p>
            ) : (
              stats.recentReceipts.map((r: any) => (
                <div
                  key={r._id}
                  className="p-3 bg-slate-950/60 rounded-lg border border-slate-800/60 flex items-center justify-between text-xs hover:border-slate-700 transition-colors"
                >
                  <div>
                    <div className="font-semibold text-white flex items-center gap-2">
                      <span>{r.receiptNumber}</span>
                      <span className="text-[10px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded">
                        Ref: {r.deliveryId?.deliveryNumber || 'Delivery'}
                      </span>
                    </div>
                    <div className="text-slate-400 text-[11px] mt-0.5">
                      {r.partyId?.name || 'Party'} • {formatDateDDMMYY(r.receiptDate)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="font-bold text-emerald-400">{r.totalWeightKg} KG</div>
                      <div className="text-[11px] text-slate-400">
                        {r.finishedRolls} Finished Rolls
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadReceiptPdf(r)}
                      disabled={downloadingReceiptId === r._id}
                      className="p-1.5 bg-slate-800 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-400 border border-slate-700 rounded transition-colors"
                      title="Download Material Receipt Slip PDF"
                    >
                      {downloadingReceiptId === r._id ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                      ) : (
                        <Download className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
