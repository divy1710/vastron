import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet,
  Download,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { TfoService } from '../services/tfo.service';
import type { TFODelivery, TFOParty, TFOReceipt } from '../types/tfo.types';
import {
  exportTfoPartySummaryExcel,
  exportTfoPartySummaryPDF,
  exportTfoDeliveriesExcel,
  exportTfoDeliveriesPDF,
  exportTfoReceiptsExcel,
  exportTfoReceiptsPDF,
  exportSingleDeliveryPDF,
  exportSingleReceiptPDF,
} from '../utils/tfo-export';
import { formatDateDDMMYY } from '@/utils/dateFormat';

export const TfoReportsPage: React.FC = () => {
  const { user } = useAuth();
  const [reportType, setReportType] = useState<'PARTY' | 'DELIVERY' | 'RECEIPT'>('PARTY');
  const [parties, setParties] = useState<TFOParty[]>([]);
  const [selectedPartyId, setSelectedPartyId] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [downloadingDeliveryId, setDownloadingDeliveryId] = useState<string | null>(null);
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<string | null>(null);

  // Data states
  const [partyBalances, setPartyBalances] = useState<any[]>([]);
  const [deliveries, setDeliveries] = useState<TFODelivery[]>([]);
  const [receipts, setReceipts] = useState<TFOReceipt[]>([]);

  const fetchReportData = async () => {
    try {
      setLoading(true);
      const partyList = await TfoService.getParties({ activeOnly: true });
      setParties(partyList);

      if (reportType === 'PARTY') {
        const stats = await TfoService.getDashboardStats({
          partyId: selectedPartyId || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        });
        setPartyBalances(stats.partyBalances);
      } else if (reportType === 'DELIVERY') {
        const delRes = await TfoService.getDeliveries({
          partyId: selectedPartyId || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          limit: 200,
        });
        setDeliveries(delRes.items);
      } else {
        const recRes = await TfoService.getReceipts({
          partyId: selectedPartyId || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          limit: 200,
        });
        setReceipts(recRes.items);
      }
    } catch (err: any) {
      toast.error('Failed to load report data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, [reportType, selectedPartyId, startDate, endDate]);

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

  const handleDownloadSinglePdf = async (receipt: any) => {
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

  const handleExportPDF = () => {
    const factoryName = user?.factoryName || 'Textile Production Unit';
    if (reportType === 'PARTY') {
      if (partyBalances.length === 0) {
        toast.error('No party balance data to export');
        return;
      }
      exportTfoPartySummaryPDF(partyBalances, factoryName);
      toast.success('Party summary PDF downloaded');
    } else if (reportType === 'DELIVERY') {
      if (deliveries.length === 0) {
        toast.error('No deliveries to export');
        return;
      }
      exportTfoDeliveriesPDF(deliveries, factoryName);
      toast.success('Delivery register PDF downloaded');
    } else {
      if (receipts.length === 0) {
        toast.error('No receipts to export');
        return;
      }
      exportTfoReceiptsPDF(receipts, factoryName);
      toast.success('Receipts register PDF downloaded');
    }
  };

  const handleExportExcel = () => {
    const factoryName = user?.factoryName || 'Textile Production Unit';
    if (reportType === 'PARTY') {
      if (partyBalances.length === 0) {
        toast.error('No party balance data to export');
        return;
      }
      exportTfoPartySummaryExcel(partyBalances, factoryName);
      toast.success('Party summary Excel downloaded');
    } else if (reportType === 'DELIVERY') {
      if (deliveries.length === 0) {
        toast.error('No deliveries to export');
        return;
      }
      exportTfoDeliveriesExcel(deliveries, factoryName);
      toast.success('Delivery register Excel downloaded');
    } else {
      if (receipts.length === 0) {
        toast.error('No receipts to export');
        return;
      }
      exportTfoReceiptsExcel(receipts, factoryName);
      toast.success('Receipts register Excel downloaded');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 p-4 rounded-xl border border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-cyan-400" />
            <span>TFO Job Work Reports & Export</span>
          </h2>
          <p className="text-xs text-slate-400">
            Export official party balances, registers, and delivery statements in PDF & Excel formats
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
          <button
            onClick={handleExportPDF}
            className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-rose-400 hover:text-rose-300 border border-slate-700 rounded-lg text-xs font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
          <button
            onClick={handleExportExcel}
            className="flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-emerald-600/20 transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* Report Configuration & Filters Bar */}
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl flex flex-col lg:flex-row lg:flex-wrap lg:items-center justify-between gap-3 sm:gap-4">
        {/* Toggle Report Type */}
        <div className="grid grid-cols-1 sm:inline-flex w-full sm:w-auto rounded-lg bg-slate-800/80 p-1 border border-slate-700 gap-1 sm:gap-0">
          <button
            onClick={() => setReportType('PARTY')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
              reportType === 'PARTY'
                ? 'bg-cyan-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Party Summary Report
          </button>
          <button
            onClick={() => setReportType('DELIVERY')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
              reportType === 'DELIVERY'
                ? 'bg-cyan-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Delivery Register Report
          </button>
          <button
            onClick={() => setReportType('RECEIPT')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
              reportType === 'RECEIPT'
                ? 'bg-cyan-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Material Receipts Report
          </button>
        </div>

        {/* Filter Inputs */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
          <select
            value={selectedPartyId}
            onChange={(e) => setSelectedPartyId(e.target.value)}
            className="w-full sm:w-auto bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:ring-1 focus:ring-cyan-500 focus:outline-none"
          >
            <option value="">All TFO Parties</option>
            {parties.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-[1fr_auto_1fr] sm:flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full sm:w-auto min-w-0 bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-2 focus:ring-1 focus:ring-cyan-500 focus:outline-none"
              title="Start Date"
            />
            <span className="text-slate-500 text-xs text-center">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full sm:w-auto min-w-0 bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-2 focus:ring-1 focus:ring-cyan-500 focus:outline-none"
              title="End Date"
            />
          </div>

          <button
            onClick={() => {
              setSelectedPartyId('');
              setStartDate('');
              setEndDate('');
            }}
            className="w-full sm:w-auto flex items-center justify-center gap-1.5 p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-colors"
            title="Reset Filters"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="sm:hidden text-xs font-medium">Reset Filters</span>
          </button>
        </div>
      </div>

      {/* Report Preview */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <span>Report Preview</span>
            <span className="text-xs text-slate-400">
              ({reportType === 'PARTY' ? partyBalances.length : reportType === 'DELIVERY' ? deliveries.length : receipts.length} records)
            </span>
          </h3>
          <span className="text-xs text-cyan-400 font-mono">
            {user?.factoryName || 'Factory Unit'}
          </span>
        </div>

        <div className="overflow-x-auto">
          {reportType === 'PARTY' ? (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="px-4 py-3">Party Name</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3 text-right">Delivered Yarn</th>
                  <th className="px-4 py-3 text-right">Received Yarn</th>
                  <th className="px-4 py-3 text-center">Shortage %</th>
                  <th className="px-4 py-3 text-right text-cyan-400">Without Shortage</th>
                  <th className="px-4 py-3 text-right text-amber-300">With Shortage</th>
                  <th className="px-4 py-3 text-right">Rolls Given</th>
                  <th className="px-4 py-3 text-right">Rolls Returned</th>
                  <th className="px-4 py-3 text-right">Pending Rolls</th>
                  <th className="px-4 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={11} className="text-center py-8 text-slate-500">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
                      Loading report data...
                    </td>
                  </tr>
                ) : partyBalances.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="text-center py-8 text-slate-500">
                      No records found for the selected criteria.
                    </td>
                  </tr>
                ) : (
                  partyBalances.map((pb) => (
                    <tr key={pb.partyId} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3 font-semibold text-white">{pb.partyName}</td>
                      <td className="px-4 py-3 text-slate-400 font-mono">{pb.phone || '—'}</td>
                      <td className="px-4 py-3 text-right text-slate-300 font-mono">
                        {Number(pb.deliveredWeightKg || 0).toLocaleString('en-IN')} KG
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-400 font-mono font-medium">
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
                      <td className="px-4 py-3 text-right text-slate-300 font-mono">
                        {Number(pb.rollsGiven ?? pb.filledRollsReceived ?? pb.finishedRolls ?? 0).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-400 font-mono">
                        {Number(pb.rollsReturned ?? pb.emptyRollsReturned ?? 0).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-amber-400 font-mono">
                        {Number(pb.pendingRolls ?? pb.emptyRollsPendingReturn ?? 0).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            pb.openDeliveries > 0
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {pb.openDeliveries > 0 ? `${pb.openDeliveries} Open` : 'Settled'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : reportType === 'DELIVERY' ? (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="px-4 py-3">Delivery No</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Party</th>
                  <th className="px-4 py-3">Specifications</th>
                  <th className="px-4 py-3 text-right">Delivered KG</th>
                  <th className="px-4 py-3 text-center">Shortage %</th>
                  <th className="px-4 py-3 text-right">Received KG</th>
                  <th className="px-4 py-3 text-right text-cyan-400">Without Shortage</th>
                  <th className="px-4 py-3 text-right text-amber-300">With Shortage</th>
                  <th className="px-4 py-3 text-right">Rolls Given</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Challan PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={12} className="text-center py-8 text-slate-500">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
                      Loading report data...
                    </td>
                  </tr>
                ) : deliveries.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="text-center py-8 text-slate-500">
                      No deliveries found for the selected criteria.
                    </td>
                  </tr>
                ) : (
                  deliveries.map((d) => (
                    <tr key={d._id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-cyan-400">
                        {d.deliveryNumber}
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        {formatDateDDMMYY(d.deliveryDate)}
                      </td>
                      <td className="px-4 py-3 font-medium text-white">
                        {d.partyId?.name || 'Party'}
                      </td>
                      <td className="px-4 py-3 text-slate-300 max-w-xs truncate">
                        {d.items
                          .map((i) => `${i.yarnQuality} ${i.denier}D @ ${i.requiredTpm} TPM`)
                          .join(', ')}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-200 font-mono">
                        {Number(d.totalWeightKg || 0).toLocaleString('en-IN')} KG
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                          {d.shortagePercentage !== undefined ? `${d.shortagePercentage}%` : '0%'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-400 font-mono font-medium">
                        {Number(d.receivedWeightKg || 0).toLocaleString('en-IN')} KG
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-cyan-400 font-mono">
                        {Number(
                          d.pendingWithoutShortageKg ??
                          d.pendingWeightKg ??
                          Math.max(0, (d.totalWeightKg || 0) - (d.receivedWeightKg || 0))
                        ).toLocaleString('en-IN')}{' '}
                        KG
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-amber-300 font-mono">
                        {Number(
                          d.pendingWithShortageKg ??
                          d.pendingWeightKg ??
                          Math.max(0, (d.totalWeightKg || 0) - (d.receivedWeightKg || 0))
                        ).toLocaleString('en-IN')}{' '}
                        KG
                      </td>
                      <td className="px-4 py-3 text-right text-slate-300 font-mono">
                        {Number(d.emptyRollsGiven || 0).toLocaleString('en-IN')}
                      </td>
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
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDownloadDeliveryPdf(d)}
                          disabled={downloadingDeliveryId === d._id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-400 border border-slate-700 rounded text-[10px] font-semibold transition-colors"
                          title="Download Delivery Challan PDF"
                        >
                          {downloadingDeliveryId === d._id ? (
                            <RefreshCw className="w-3 h-3 animate-spin text-cyan-400" />
                          ) : (
                            <Download className="w-3 h-3 text-cyan-400" />
                          )}
                          <span>PDF</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="px-4 py-3">Receipt No</th>
                  <th className="px-4 py-3">Receipt Date</th>
                  <th className="px-4 py-3">TFO Party</th>
                  <th className="px-4 py-3">Delivery Ref</th>
                  <th className="px-4 py-3">Items Specification</th>
                  <th className="px-4 py-3 text-right">Finished Rolls</th>
                  <th className="px-4 py-3 text-right">Received Weight</th>
                  <th className="px-4 py-3 text-right">Empty Ret</th>
                  <th className="px-4 py-3 text-right">Slip PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="text-center py-8 text-slate-500">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-500" />
                      Loading receipts report...
                    </td>
                  </tr>
                ) : receipts.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center py-8 text-slate-500">
                      No material receipts found for the selected criteria.
                    </td>
                  </tr>
                ) : (
                  receipts.map((r) => (
                    <tr key={r._id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-emerald-400">
                        {r.receiptNumber}
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        {formatDateDDMMYY(r.receiptDate)}
                      </td>
                      <td className="px-4 py-3 font-medium text-white">
                        {r.partyId?.name || 'Party'}
                      </td>
                      <td className="px-4 py-3 font-mono text-cyan-400">
                        {r.deliveryId?.deliveryNumber || '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-300 max-w-xs truncate">
                        {r.items
                          ?.map(
                            (i) =>
                              `${i.yarnQuality} ${i.denier}D @ ${i.actualTpm || i.requiredTpm} TPM`,
                          )
                          .join(', ') || '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-200 font-mono">
                        {Number(r.finishedRolls || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-400 font-bold font-mono">
                        {Number(r.totalWeightKg || 0).toLocaleString('en-IN')} KG
                      </td>
                      <td className="px-4 py-3 text-right text-amber-400 font-mono">
                        {Number(r.emptyRollsReturned || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDownloadSinglePdf(r)}
                          disabled={downloadingReceiptId === r._id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-400 border border-slate-700 rounded text-[10px] font-semibold transition-colors"
                          title="Download Receipt PDF"
                        >
                          {downloadingReceiptId === r._id ? (
                            <RefreshCw className="w-3 h-3 animate-spin text-emerald-400" />
                          ) : (
                            <Download className="w-3 h-3 text-emerald-400" />
                          )}
                          <span>PDF</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
