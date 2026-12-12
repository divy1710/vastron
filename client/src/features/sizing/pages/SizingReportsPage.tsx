import React, { useEffect, useState } from 'react';
import {
  FileSpreadsheet,
  FileDown,
  PackageCheck,
  Truck,
  Disc,
  Printer,
  Calendar,
} from 'lucide-react';
import { SizingService } from '../services/sizing.service';
import {
  exportOrdersReportPDF,
  exportPipeLedgerPDF,
  exportSizingOrdersExcel,
  exportPipeLedgerExcel,
} from '../utils/sizing-export';
import type { SizingOrder, SizingParty, PipeMovementLedgerEntry } from '../types/sizing.types';

export const SizingReportsPage: React.FC = () => {
  const [orders, setOrders] = useState<SizingOrder[]>([]);
  const [parties, setParties] = useState<SizingParty[]>([]);
  const [movements, setMovements] = useState<PipeMovementLedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);

  // Date filters for custom reports
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [o, p, m] = await Promise.all([
        SizingService.getOrders({ fromDate: fromDate || undefined, toDate: toDate || undefined }),
        SizingService.getParties(),
        SizingService.getPipeMovements({ fromDate: fromDate || undefined, toDate: toDate || undefined }),
      ]);
      setOrders(o);
      setParties(p);
      setMovements(m);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, [fromDate, toDate]);

  // Derived filtered sets
  const safeOrders = Array.isArray(orders) ? orders : [];
  const pendingPickupOrders = safeOrders.filter((o) => (o.totalEmptyPipesIssued ?? o.totalPipesIssued ?? 0) < o.numberOfBeams);
  const pendingDeliveryOrders = safeOrders.filter((o) => (o.totalBeamsDelivered ?? 0) < o.numberOfBeams);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <FileSpreadsheet className="w-6 h-6 text-indigo-400" />
            Sizing Beam Reports & Data Export
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Export audit ledgers, pending balance statements, and company accounts with VASTRON watermark branding ({parties.length} active companies).
          </p>
        </div>

        {/* Date Filter Bar */}
        <div className="grid grid-cols-[auto_1fr_auto_1fr] sm:flex items-center gap-2 bg-slate-900 border border-slate-800 p-2 rounded-lg w-full sm:w-auto">
          <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full sm:w-auto min-w-0 bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded px-2 py-1.5 sm:py-1"
          />
          <span className="text-xs text-slate-400 text-center">to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full sm:w-auto min-w-0 bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded px-2 py-1.5 sm:py-1"
          />
        </div>
      </div>

      {/* Report Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Report 1: Sizing Orders Master Report */}
        <div className="p-5 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between text-indigo-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">All Sizing Orders (Soda)</span>
              <Printer className="w-4 h-4" />
            </div>
            <h3 className="text-base font-semibold text-white">Order Tracking Master Report</h3>
            <p className="text-xs text-slate-400 mt-1">
              Complete list of all sizing orders with specs, pipe counts, beam delivery status, and rates.
            </p>
            <div className="mt-3 text-xs text-slate-300">
              Total Records: <span className="font-bold text-white">{orders.length}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
            <button
              onClick={() => exportOrdersReportPDF(orders, 'All Sizing Orders')}
              disabled={loading || orders.length === 0}
              className="flex-1 py-1.5 px-3 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5" /> PDF (Watermarked)
            </button>
            <button
              onClick={() => exportSizingOrdersExcel(orders, 'All_Sizing_Orders')}
              disabled={loading || orders.length === 0}
              className="py-1.5 px-3 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 border border-slate-700 transition-colors disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5 text-indigo-400" /> Excel
            </button>
          </div>
        </div>

        {/* Report 2: Pending Pipe Pickup Report */}
        <div className="p-5 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between text-sky-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">Action Needed</span>
              <Truck className="w-4 h-4" />
            </div>
            <h3 className="text-base font-semibold text-white">Pending Empty Pipe Pickup</h3>
            <p className="text-xs text-slate-400 mt-1">
              Orders where empty pipes are ordered but not yet collected by the sizing company's tempo.
            </p>
            <div className="mt-3 text-xs text-slate-300">
              Pending Orders: <span className="font-bold text-sky-400">{pendingPickupOrders.length}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
            <button
              onClick={() => exportOrdersReportPDF(pendingPickupOrders, 'Pending Pipe Pickup Report')}
              disabled={loading || pendingPickupOrders.length === 0}
              className="flex-1 py-1.5 px-3 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5" /> PDF Report
            </button>
            <button
              onClick={() => exportSizingOrdersExcel(pendingPickupOrders, 'Pending_Pipe_Pickups')}
              disabled={loading || pendingPickupOrders.length === 0}
              className="py-1.5 px-3 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 border border-slate-700 transition-colors disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5 text-sky-400" /> Excel
            </button>
          </div>
        </div>

        {/* Report 3: Pending Sized Beam Delivery */}
        <div className="p-5 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between text-emerald-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">Production Follow-Up</span>
              <PackageCheck className="w-4 h-4" />
            </div>
            <h3 className="text-base font-semibold text-white">Pending Sized Beam Delivery</h3>
            <p className="text-xs text-slate-400 mt-1">
              Orders currently pending beam return from external sizing parties to feed our loom shed.
            </p>
            <div className="mt-3 text-xs text-slate-300">
              Pending Orders: <span className="font-bold text-emerald-400">{pendingDeliveryOrders.length}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
            <button
              onClick={() => exportOrdersReportPDF(pendingDeliveryOrders, 'Pending Beam Delivery Report')}
              disabled={loading || pendingDeliveryOrders.length === 0}
              className="flex-1 py-1.5 px-3 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5" /> PDF Report
            </button>
            <button
              onClick={() => exportSizingOrdersExcel(pendingDeliveryOrders, 'Pending_Beam_Deliveries')}
              disabled={loading || pendingDeliveryOrders.length === 0}
              className="py-1.5 px-3 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 border border-slate-700 transition-colors disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5 text-emerald-400" /> Excel
            </button>
          </div>
        </div>

        {/* Report 4: Pipe Movement Audit Ledger */}
        <div className="p-5 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between text-amber-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">Audit History</span>
              <Disc className="w-4 h-4" />
            </div>
            <h3 className="text-base font-semibold text-white">Pipe Movement Transaction Ledger</h3>
            <p className="text-xs text-slate-400 mt-1">
              Complete chronological audit trail of all pipe dispatches and returns with tempo and challan numbers.
            </p>
            <div className="mt-3 text-xs text-slate-300">
              Movements: <span className="font-bold text-white">{movements.length}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
            <button
              onClick={() => exportPipeLedgerPDF(movements)}
              disabled={loading || movements.length === 0}
              className="flex-1 py-1.5 px-3 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5" /> PDF Ledger
            </button>
            <button
              onClick={() => exportPipeLedgerExcel(movements)}
              disabled={loading || movements.length === 0}
              className="py-1.5 px-3 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 border border-slate-700 transition-colors disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5 text-amber-400" /> Excel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SizingReportsPage;
