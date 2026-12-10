import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  FileText,
  Truck,
  PackageCheck,
  Disc,
  Clock,
  Copy,
  Check,
  FileDown,
  Building,
} from 'lucide-react';
import { SizingService } from '../services/sizing.service';
import { exportSingleOrderPDF } from '../utils/sizing-export';
import type { SizingPipePickup, SizingDelivery } from '../types/sizing.types';
import { useTheme } from '@/context/ThemeContext';
import { formatDateDDMMYY } from '@/utils/dateFormat';

export const SizingOrderDetailPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedMessage, setCopiedMessage] = useState(false);

  const fetchOrderDetail = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await SizingService.getOrderById(id);
      setOrder(data);
    } catch (err: any) {
      setError(err?.response?.data?.message || err.message || 'Failed to load sizing order details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrderDetail();
  }, [id]);

  const handleCopyMessage = () => {
    if (!order?.originalMessage) return;
    navigator.clipboard.writeText(order.originalMessage);
    setCopiedMessage(true);
    setTimeout(() => setCopiedMessage(false), 2000);
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-400 text-sm">
        Loading order details...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 text-center space-y-4">
        <div className="text-red-400 text-sm">{error || 'Order not found'}</div>
        <button
          onClick={() => navigate('/sizing/orders')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-200 bg-slate-800 rounded-md"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Sizing Orders
        </button>
      </div>
    );
  }

  const partyName =
    typeof order.partyId === 'object' && order.partyId !== null
      ? order.partyId.name
      : String(order.partyId || '—');

  const numberOfBeams = Number(order.numberOfBeams || 0);
  const totalPipesIssued = Number(order.totalEmptyPipesIssued || 0);
  const pendingPickup = Math.max(0, numberOfBeams - totalPipesIssued);
  const totalBeamsDelivered = Number(order.totalBeamsDelivered || 0);
  const pendingDelivery = Math.max(0, numberOfBeams - totalBeamsDelivered);
  const totalPipesReturned = Number(order.totalPipesReturned || 0);
  const pipesWithParty = Math.max(0, totalPipesIssued - totalPipesReturned);

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/sizing/orders"
            className={`p-2 rounded-lg border transition-colors ${
              isLight
                ? 'bg-white border-[#E6E0D8] text-[#49372B] hover:text-[#30251F] hover:bg-[#FAF8F5]'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className={`text-xl font-bold font-mono ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                {order.orderNumber}
              </h1>
              <span className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                isLight
                  ? 'bg-[#F2EFEB] text-[#49372B] border-[#D8CEC3]'
                  : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
              }`}>
                {order.status}
              </span>
            </div>
            <div className={`text-xs mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Ordered on {formatDateDDMMYY(order.orderDate)} • Party:{' '}
              <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{partyName}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportSingleOrderPDF(order, order.pickups, order.deliveries)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
              isLight
                ? 'bg-white border-[#E6E0D8] text-[#49372B] hover:bg-[#FAF8F5]'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
          >
            <FileDown className={`w-3.5 h-3.5 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`} />
            Download Soda PDF
          </button>
          <Link
            to={`/sizing/pickups`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg shadow-sm transition-colors ${
              isLight
                ? 'bg-[#49372B] hover:bg-[#30251F] text-white shadow-xs'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            Record Pipe Pickup
          </Link>
          <Link
            to={`/sizing/deliveries`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg shadow-sm transition-colors ${
              isLight
                ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            <PackageCheck className="w-3.5 h-3.5" />
            Receive Beams
          </Link>
        </div>
      </div>

      {/* Balance Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className={`p-3.5 rounded-xl border text-center shadow-xs ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
        }`}>
          <div className={`text-[11px] uppercase tracking-wider font-semibold ${
            isLight ? 'text-[#92714F]' : 'text-slate-400'
          }`}>Pipes Required</div>
          <div className={`text-xl font-bold mt-1 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{numberOfBeams}</div>
          <div className={`text-[10px] mt-0.5 ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`}>{numberOfBeams} beams ordered</div>
        </div>

        <div className={`p-3.5 rounded-xl border text-center shadow-xs ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
        }`}>
          <div className={`text-[11px] uppercase tracking-wider font-semibold ${
            isLight ? 'text-[#92714F]' : 'text-slate-400'
          }`}>Pipes Given</div>
          <div className={`text-xl font-bold mt-1 ${isLight ? 'text-sky-700' : 'text-sky-400'}`}>{totalPipesIssued}</div>
          <div className={`text-[10px] mt-0.5 ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`}>collected by party</div>
        </div>

        <div className={`p-3.5 rounded-xl border text-center shadow-xs ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
        }`}>
          <div className={`text-[11px] uppercase tracking-wider font-semibold ${
            isLight ? 'text-[#92714F]' : 'text-slate-400'
          }`}>Pending Pickup</div>
          <div className={`text-xl font-bold mt-1 ${
            pendingPickup > 0 ? (isLight ? 'text-amber-800' : 'text-amber-400') : (isLight ? 'text-[#6B5B52]' : 'text-slate-400')
          }`}>
            {pendingPickup}
          </div>
          <div className={`text-[10px] mt-0.5 ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`}>{pendingPickup > 0 ? 'yet to collect' : 'fully issued'}</div>
        </div>

        <div className={`p-3.5 rounded-xl border text-center shadow-xs ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
        }`}>
          <div className={`text-[11px] uppercase tracking-wider font-semibold ${
            isLight ? 'text-[#92714F]' : 'text-slate-400'
          }`}>Beams Delivered</div>
          <div className={`text-xl font-bold mt-1 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>{totalBeamsDelivered}</div>
          <div className={`text-[10px] mt-0.5 ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`}>received at factory</div>
        </div>

        <div className={`p-3.5 rounded-xl border text-center shadow-xs ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
        }`}>
          <div className={`text-[11px] uppercase tracking-wider font-semibold ${
            isLight ? 'text-[#92714F]' : 'text-slate-400'
          }`}>Pending Delivery</div>
          <div className={`text-xl font-bold mt-1 ${
            pendingDelivery > 0 ? (isLight ? 'text-purple-700' : 'text-purple-400') : (isLight ? 'text-[#6B5B52]' : 'text-slate-400')
          }`}>
            {pendingDelivery}
          </div>
          <div className={`text-[10px] mt-0.5 ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`}>{pendingDelivery > 0 ? 'awaiting return' : 'all delivered'}</div>
        </div>

        <div className={`p-3.5 rounded-xl border text-center shadow-xs ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
        }`}>
          <div className={`text-[11px] uppercase tracking-wider font-semibold ${
            isLight ? 'text-[#92714F]' : 'text-slate-400'
          }`}>Pipes With Party</div>
          <div className={`text-xl font-bold mt-1 ${
            pipesWithParty > 0 ? (isLight ? 'text-rose-700' : 'text-rose-400') : (isLight ? 'text-emerald-700' : 'text-emerald-400')
          }`}>
            {pipesWithParty}
          </div>
          <div className={`text-[10px] mt-0.5 ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`}>{totalPipesReturned} pipes returned</div>
        </div>
      </div>

      {/* Pipes Currently With Party Badges */}
      {order.currentlyIssuedPipes && order.currentlyIssuedPipes.length > 0 && (
        <div className={`p-3.5 rounded-xl border flex items-center justify-between shadow-xs ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
        }`}>
          <div className="flex items-center gap-2">
            <Disc className={`w-4 h-4 shrink-0 ${isLight ? 'text-amber-700' : 'text-amber-400'}`} />
            <span className={`text-xs font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
              Pipe numbers currently with {partyName}:
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {order.currentlyIssuedPipes.map((p: string) => (
              <span
                key={p}
                className={`px-2 py-0.5 rounded text-xs font-mono font-bold border ${
                  isLight
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-amber-500/15 border-amber-500/30 text-amber-200'
                }`}
              >
                #{p}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Section A & B: Specifications & Party Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Specifications */}
        <div className={`lg:col-span-2 rounded-2xl border p-5 space-y-4 shadow-xs ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
        }`}>
          <h2 className={`text-sm font-bold flex items-center gap-2 border-b pb-2 ${
            isLight ? 'text-[#30251F] border-[#E6E0D8]' : 'text-white border-slate-800'
          }`}>
            <FileText className={`w-4 h-4 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
            Sizing Specifications & Order Details
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <span className={`block mb-0.5 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Item Name:</span>
              <span className={`font-semibold text-sm ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{order.itemName}</span>
            </div>
            <div>
              <span className={`block mb-0.5 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Pipe Size:</span>
              <span className={`font-semibold text-sm ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{order.pipeSize}</span>
            </div>
            <div>
              <span className={`block mb-0.5 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Ends (Tar):</span>
              <span className={`font-semibold text-sm ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{order.ends?.toLocaleString()}</span>
            </div>
            <div>
              <span className={`block mb-0.5 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Fabric Width:</span>
              <span className={`font-semibold text-sm ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{order.width}</span>
            </div>
            <div>
              <span className={`block mb-0.5 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Beams Ordered:</span>
              <span className={`font-semibold text-sm ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{order.numberOfBeams}</span>
            </div>
            <div>
              <span className={`block mb-0.5 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Length in Meters:</span>
              <span className={`font-semibold text-sm ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{order.lengthMeters?.toLocaleString()} m</span>
            </div>
            <div>
              <span className={`block mb-0.5 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Rate (₹):</span>
              <span className={`font-bold text-sm ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>₹{order.rate}</span>
            </div>
            <div>
              <span className={`block mb-0.5 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Remarks:</span>
              <span className={isLight ? 'text-[#30251F]' : 'text-slate-200'}>{order.remarks || '—'}</span>
            </div>
          </div>
        </div>

        {/* Party Details */}
        <div className={`rounded-2xl border p-5 space-y-3 shadow-xs ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
        }`}>
          <h2 className={`text-sm font-bold flex items-center gap-2 border-b pb-2 ${
            isLight ? 'text-[#30251F] border-[#E6E0D8]' : 'text-white border-slate-800'
          }`}>
            <Building className={`w-4 h-4 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
            Sizing Party Information
          </h2>

          <div className="space-y-2.5 text-xs">
            <div>
              <span className={`block text-[11px] ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Company:</span>
              <span className={`font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{partyName}</span>
            </div>
            <div>
              <span className={`block text-[11px] ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>GST Number:</span>
              <span className={`font-mono font-medium ${isLight ? 'text-[#49372B]' : 'text-slate-200'}`}>{order.gstNumber || '—'}</span>
            </div>
            {order.partyId?.contactPerson && (
              <div>
                <span className={`block text-[11px] ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Contact Person:</span>
                <span className={isLight ? 'text-[#30251F]' : 'text-slate-200'}>
                  {order.partyId.contactPerson} {order.partyId.mobileNumber ? `(${order.partyId.mobileNumber})` : ''}
                </span>
              </div>
            )}
            {order.partyId?.address && (
              <div>
                <span className={`block text-[11px] ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>Address:</span>
                <span className={isLight ? 'text-[#6B5B52]' : 'text-slate-300'}>{order.partyId.address}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section C: Original WhatsApp Message Card */}
      {order.originalMessage && (
        <div className={`rounded-2xl border p-5 space-y-3 shadow-xs ${
          isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-900/90 border-emerald-800/40'
        }`}>
          <div className="flex items-center justify-between">
            <h2 className={`text-sm font-bold flex items-center gap-2 ${
              isLight ? 'text-[#49372B]' : 'text-emerald-300'
            }`}>
              <FileText className={`w-4 h-4 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
              Original Sizing Order Message (WhatsApp Record)
            </h2>
            <button
              onClick={handleCopyMessage}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                isLight
                  ? 'text-[#49372B] bg-white border-[#D8CEC3] hover:bg-[#F2EFEB]'
                  : 'text-emerald-300 bg-emerald-950/60 border-emerald-700/50 hover:bg-emerald-900/60'
              }`}
            >
              {copiedMessage ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedMessage ? 'Copied!' : 'Copy Message'}
            </button>
          </div>
          <div className={`p-4 rounded-xl border font-mono text-xs whitespace-pre-wrap leading-relaxed select-text ${
            isLight
              ? 'bg-white border-[#E6E0D8] text-[#30251F]'
              : 'bg-slate-950 border-slate-800 text-slate-300'
          }`}>
            {order.originalMessage}
          </div>
        </div>
      )}

      {/* Pickups and Deliveries Grids */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Pickups Table */}
        <div className={`rounded-2xl border p-5 space-y-3 shadow-xs ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
        }`}>
          <div className="flex items-center justify-between">
            <h3 className={`text-sm font-bold flex items-center gap-2 ${
              isLight ? 'text-[#30251F]' : 'text-white'
            }`}>
              <Truck className={`w-4 h-4 ${isLight ? 'text-sky-700' : 'text-sky-400'}`} />
              Empty Pipe Pickups ({order.pickups?.length || 0})
            </h3>
          </div>

          {!order.pickups || order.pickups.length === 0 ? (
            <div className={`py-6 text-center text-xs ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              No empty pipe pickups recorded yet for this order.
            </div>
          ) : (
            <div className={`divide-y ${isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800'}`}>
              {order.pickups.map((p: SizingPipePickup) => (
                <div key={p._id} className="py-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                      Challan: {p.challanNumber} • Tempo: {p.tempoNumber}
                    </span>
                    <span className={`px-2 py-0.5 rounded font-bold border ${
                      isLight
                        ? 'bg-sky-50 text-sky-900 border-sky-300'
                        : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                    }`}>
                      {p.numberOfPipes} pipes
                    </span>
                  </div>
                  <div className={`text-[11px] flex items-center gap-2 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                    <Clock className="w-3 h-3" />
                    {formatDateDDMMYY(p.pickupDate)}
                    {p.remarks && <span>• {p.remarks}</span>}
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {p.pipeNumbers?.map((num: string) => (
                      <span
                        key={num}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                          isLight
                            ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B]'
                            : 'bg-slate-800 border-slate-700 text-slate-300'
                        }`}
                      >
                        #{num}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Deliveries Table */}
        <div className={`rounded-2xl border p-5 space-y-3 shadow-xs ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
        }`}>
          <div className="flex items-center justify-between">
            <h3 className={`text-sm font-bold flex items-center gap-2 ${
              isLight ? 'text-[#30251F]' : 'text-white'
            }`}>
              <PackageCheck className={`w-4 h-4 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`} />
              Sized Beam Deliveries ({order.deliveries?.length || 0})
            </h3>
          </div>

          {!order.deliveries || order.deliveries.length === 0 ? (
            <div className={`py-6 text-center text-xs ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              No sized beam deliveries received yet for this order.
            </div>
          ) : (
            <div className={`divide-y ${isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800'}`}>
              {order.deliveries.map((d: SizingDelivery) => (
                <div key={d._id} className="py-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                      Challan: {d.deliveryChallanNumber} • Tempo: {d.tempoNumber}
                    </span>
                    <span className={`px-2 py-0.5 rounded font-bold border ${
                      isLight
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    }`}>
                      {d.numberOfBeamsDelivered} beams{d.lengthReceivedMeters ? ` (${d.lengthReceivedMeters.toLocaleString()} m)` : ''}
                    </span>
                  </div>
                  <div className={`text-[11px] flex items-center gap-2 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                    <Clock className="w-3 h-3" />
                    {formatDateDDMMYY(d.deliveryDate)}
                    {d.remarks && <span>• {d.remarks}</span>}
                  </div>
                  {d.pipeNumbersReturned && d.pipeNumbersReturned.length > 0 && (
                    <div className={`flex flex-wrap items-center gap-1 mt-1 text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                      <span>Returned pipes:</span>
                      {d.pipeNumbersReturned.map((num: string) => (
                        <span
                          key={num}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                            isLight
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold'
                              : 'bg-emerald-950/60 border-emerald-800/50 text-emerald-300'
                          }`}
                        >
                          #{num}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Movement Timeline */}
      <div className={`rounded-2xl border p-5 space-y-4 shadow-xs ${
        isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
      }`}>
        <h3 className={`text-sm font-bold flex items-center gap-2 border-b pb-2 ${
          isLight ? 'text-[#30251F] border-[#E6E0D8]' : 'text-white border-slate-800'
        }`}>
          <Clock className={`w-4 h-4 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
          Chronological Event Timeline
        </h3>

        {!order.timeline || order.timeline.length === 0 ? (
          <div className={`py-6 text-center text-xs ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>No events recorded.</div>
        ) : (
          <div className={`relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 ${
            isLight ? 'before:bg-[#E6E0D8]' : 'before:bg-slate-800'
          }`}>
            {order.timeline.map((event: any, idx: number) => (
              <div key={idx} className="relative text-xs">
                <div className={`absolute -left-6 top-0.5 w-4 h-4 rounded-full border-2 ${
                  isLight ? 'bg-white border-[#49372B]' : 'bg-slate-900 border-indigo-400'
                }`} />
                <div className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{event.description}</div>
                <div className={`text-[11px] mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                  {new Date(event.date).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default SizingOrderDetailPage;
