import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Plus,
  Search,
  Eye,
  FileDown,
  X,
  AlertCircle,
  MessageSquare,
  Pencil,
} from 'lucide-react';
import { SizingService } from '../services/sizing.service';
import { exportSingleOrderPDF } from '../utils/sizing-export';
import type { SizingOrder, SizingParty, SizingOrderStatus } from '../types/sizing.types';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';

export const SizingOrdersPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';

  const [orders, setOrders] = useState<SizingOrder[]>([]);
  const [parties, setParties] = useState<SizingParty[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedParty, setSelectedParty] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [pendingDeliveryOnly, setPendingDeliveryOnly] = useState(false);
  const [pendingPickupOnly, setPendingPickupOnly] = useState(false);

  // Create / Edit Order Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [nextOrderNum, setNextOrderNum] = useState('');
  const [formData, setFormData] = useState({
    partyId: '',
    orderDate: new Date().toISOString().slice(0, 10),
    gstNumber: '',
    itemName: '',
    pipeSize: '',
    ends: '' as any,
    width: '',
    numberOfBeams: '' as any,
    lengthMeters: '' as any,
    rate: '' as any,
    remarks: '',
    originalMessage: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ordersData, partiesData] = await Promise.all([
        SizingService.getOrders({
          partyId: selectedParty || undefined,
          status: selectedStatus || undefined,
          pendingDelivery: pendingDeliveryOnly ? 'true' : undefined,
          pendingPickup: pendingPickupOnly ? 'true' : undefined,
          search: search.trim() || undefined,
        }),
        SizingService.getParties({ isActive: true }),
      ]);
      setOrders(ordersData);
      setParties(partiesData);
    } catch (err: any) {
      setError(err?.response?.data?.message || err.message || 'Failed to load sizing orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedParty, selectedStatus, pendingDeliveryOnly, pendingPickupOnly]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData();
  };

  const openCreateModal = async () => {
    setEditingOrderId(null);
    setFormError(null);
    try {
      const nextNum = await SizingService.getNextOrderNumber();
      setNextOrderNum(nextNum);
      setFormData({
        partyId: parties.length > 0 ? parties[0]._id : '',
        orderDate: new Date().toISOString().slice(0, 10),
        gstNumber: parties.length > 0 ? parties[0].gstNumber || '' : '',
        itemName: '',
        pipeSize: '',
        ends: '',
        width: '',
        numberOfBeams: '',
        lengthMeters: '',
        rate: '',
        remarks: '',
        originalMessage: '',
      });
      setIsCreateModalOpen(true);
    } catch (err: any) {
      alert('Failed to initialize order number');
    }
  };

  const openEditModal = (order: SizingOrder) => {
    setEditingOrderId(order._id);
    setFormError(null);
    const pid =
      typeof order.partyId === 'object' && order.partyId !== null
        ? (order.partyId as any)._id || (order.partyId as any).id
        : String(order.partyId || '');
    setNextOrderNum(order.orderNumber);
    setFormData({
      partyId: pid,
      orderDate: order.orderDate
        ? new Date(order.orderDate).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      gstNumber: order.gstNumber || '',
      itemName: order.itemName || '',
      pipeSize: order.pipeSize || '',
      ends: String(order.ends ?? ''),
      width: order.width || '',
      numberOfBeams: String(order.numberOfBeams ?? ''),
      lengthMeters: String(order.lengthMeters ?? ''),
      rate: String(order.rate ?? ''),
      remarks: order.remarks || '',
      originalMessage: order.originalMessage || '',
    });
    setIsCreateModalOpen(true);
  };

  const handlePartySelectChange = (partyId: string) => {
    const p = parties.find((item) => item._id === partyId);
    setFormData((prev) => ({
      ...prev,
      partyId,
      gstNumber: p?.gstNumber || '',
    }));
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.partyId) {
      setFormError('Please select a Sizing Party');
      return;
    }
    if (!formData.itemName.trim()) {
      setFormError('Item Name is required');
      return;
    }
    if (!formData.pipeSize.trim()) {
      setFormError('Pipe Size is required');
      return;
    }
    if (!formData.ends || Number(formData.ends) <= 0) {
      setFormError('Ends must be greater than 0');
      return;
    }
    if (!formData.width.trim()) {
      setFormError('Width is required');
      return;
    }
    if (!formData.numberOfBeams || Number(formData.numberOfBeams) <= 0) {
      setFormError('Number of Beams must be at least 1');
      return;
    }
    if (!formData.lengthMeters || Number(formData.lengthMeters) <= 0) {
      setFormError('Length in meters must be greater than 0');
      return;
    }
    if (formData.rate === '' || Number(formData.rate) < 0) {
      setFormError('Rate is required (can be 0 or more)');
      return;
    }

    setSubmitting(true);
    try {
      if (editingOrderId) {
        await SizingService.updateOrder(editingOrderId, {
          gstNumber: formData.gstNumber,
          itemName: formData.itemName.trim(),
          pipeSize: formData.pipeSize.trim(),
          ends: Number(formData.ends),
          width: formData.width.trim(),
          numberOfBeams: Number(formData.numberOfBeams),
          lengthMeters: Number(formData.lengthMeters),
          rate: Number(formData.rate),
          remarks: formData.remarks.trim(),
          originalMessage: formData.originalMessage,
        });
      } else {
        await SizingService.createOrder({
          partyId: formData.partyId,
          orderDate: formData.orderDate,
          gstNumber: formData.gstNumber,
          itemName: formData.itemName.trim(),
          pipeSize: formData.pipeSize.trim(),
          ends: Number(formData.ends),
          width: formData.width.trim(),
          numberOfBeams: Number(formData.numberOfBeams),
          lengthMeters: Number(formData.lengthMeters),
          rate: Number(formData.rate),
          remarks: formData.remarks.trim(),
          originalMessage: formData.originalMessage,
        });
      }

      setIsCreateModalOpen(false);
      setEditingOrderId(null);
      fetchData();
    } catch (err: any) {
      setFormError(
        err?.response?.data?.message ||
          err.message ||
          (editingOrderId ? 'Failed to update sizing order' : 'Failed to create sizing order'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: SizingOrderStatus | string) => {
    switch (status) {
      case 'PENDING_PICKUP':
        return isLight
          ? 'bg-amber-50 text-amber-900 border-amber-300 font-semibold'
          : 'bg-amber-500/15 text-amber-300 border-amber-500/30';
      case 'PARTIAL_PICKUP':
        return isLight
          ? 'bg-sky-50 text-sky-900 border-sky-300 font-semibold'
          : 'bg-sky-500/15 text-sky-300 border-sky-500/30';
      case 'PIPES_ISSUED':
        return isLight
          ? 'bg-[#F2EFEB] text-[#49372B] border-[#D8CEC3] font-semibold'
          : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';
      case 'PARTIAL_DELIVERY':
        return isLight
          ? 'bg-purple-50 text-purple-900 border-purple-300 font-semibold'
          : 'bg-purple-500/15 text-purple-300 border-purple-500/30';
      case 'COMPLETED':
        return isLight
          ? 'bg-emerald-50 text-emerald-900 border-emerald-300 font-semibold'
          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
      case 'CANCELLED':
        return isLight
          ? 'bg-rose-50 text-rose-900 border-rose-300 font-semibold'
          : 'bg-slate-700/50 text-slate-400 border-slate-600';
      default:
        return isLight
          ? 'bg-[#FAF8F5] text-[#49372B] border-[#E6E0D8]'
          : 'bg-slate-800 text-slate-300 border-slate-700';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className={`text-2xl font-bold tracking-tight flex items-center gap-2 ${
            isLight ? 'text-[#30251F]' : 'text-white'
          }`}>
            <FileText className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
            {t('sizing.orders')}
          </h1>
          <p className={`text-xs mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            {t('sizing.subtitle')}
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg shadow-sm transition-colors ${
            isLight
              ? 'bg-[#49372B] hover:bg-[#30251F] text-white shadow-xs'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white'
          }`}
        >
          <Plus className="w-4 h-4" />
          {t('sizing.createOrder')}
        </button>
      </div>

      {error && (
        <div className={`p-4 rounded-xl border text-sm ${
          isLight ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-red-900/30 border-red-700/50 text-red-200'
        }`}>
          {error}
        </div>
      )}

      {/* Filters Bar */}
      <div className={`p-4 rounded-xl border space-y-3 ${
        isLight ? 'bg-white border-[#E6E0D8] shadow-xs' : 'bg-slate-900/80 border-slate-800'
      }`}>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="flex-1 max-w-sm relative">
            <input
              type="text"
              placeholder="Search Order #, Item, Pipe Size..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`w-full pl-9 pr-4 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 transition-colors ${
                isLight
                  ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder-[#92714F] focus:border-[#49372B] focus:ring-[#B08D62]'
                  : 'bg-slate-800/80 border-slate-700 text-white placeholder-slate-400 focus:ring-indigo-400'
              }`}
            />
            <Search className={`w-4 h-4 absolute left-2.5 top-2.5 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`} />
          </form>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
            {/* Party Filter */}
            <select
              value={selectedParty}
              onChange={(e) => setSelectedParty(e.target.value)}
              className={`w-full sm:w-auto border text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-1 transition-colors ${
                isLight
                  ? selectedParty
                    ? 'bg-[#49372B] text-white border-[#49372B] font-medium'
                    : 'bg-white border-[#D8CEC3] text-[#30251F] hover:bg-[#FAF8F5]'
                  : 'bg-slate-800 border-slate-700 text-slate-200 focus:ring-indigo-400'
              }`}
            >
              <option value="" className={isLight ? 'bg-white text-[#30251F]' : ''}>All Companies</option>
              {(Array.isArray(parties) ? parties : []).map((p) => (
                <option key={p._id} value={p._id} className={isLight ? 'bg-white text-[#30251F]' : ''}>
                  {p.name}
                </option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className={`w-full sm:w-auto border text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-1 transition-colors ${
                isLight
                  ? selectedStatus
                    ? 'bg-[#49372B] text-white border-[#49372B] font-medium'
                    : 'bg-white border-[#D8CEC3] text-[#30251F] hover:bg-[#FAF8F5]'
                  : 'bg-slate-800 border-slate-700 text-slate-200 focus:ring-indigo-400'
              }`}
            >
              <option value="" className={isLight ? 'bg-white text-[#30251F]' : ''}>All Statuses</option>
              <option value="PENDING_PICKUP" className={isLight ? 'bg-white text-[#30251F]' : ''}>Pending Pickup</option>
              <option value="PARTIAL_PICKUP" className={isLight ? 'bg-white text-[#30251F]' : ''}>Partial Pickup</option>
              <option value="PIPES_ISSUED" className={isLight ? 'bg-white text-[#30251F]' : ''}>Pipes Issued</option>
              <option value="PARTIAL_DELIVERY" className={isLight ? 'bg-white text-[#30251F]' : ''}>Partial Delivery</option>
              <option value="COMPLETED" className={isLight ? 'bg-white text-[#30251F]' : ''}>Completed</option>
              <option value="CANCELLED" className={isLight ? 'bg-white text-[#30251F]' : ''}>Cancelled</option>
            </select>
          </div>
        </div>

        {/* Quick Toggles */}
        <div className={`flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4 text-xs pt-2 border-t ${
          isLight ? 'border-[#E6E0D8]' : 'border-slate-800/60'
        }`}>
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <label className={`flex items-center gap-2 cursor-pointer font-medium ${
              isLight ? 'text-[#30251F]' : 'text-slate-300'
            }`}>
              <input
                type="checkbox"
                checked={pendingDeliveryOnly}
                onChange={(e) => setPendingDeliveryOnly(e.target.checked)}
                className={`rounded ${
                  isLight
                    ? 'border-[#D8CEC3] text-[#49372B] focus:ring-[#B08D62] accent-[#49372B]'
                    : 'border-slate-700 text-indigo-600 focus:ring-indigo-400 bg-slate-800'
                }`}
              />
              <span>Show Orders Pending Delivery</span>
            </label>
            <label className={`flex items-center gap-2 cursor-pointer font-medium ${
              isLight ? 'text-[#30251F]' : 'text-slate-300'
            }`}>
              <input
                type="checkbox"
                checked={pendingPickupOnly}
                onChange={(e) => setPendingPickupOnly(e.target.checked)}
                className={`rounded ${
                  isLight
                    ? 'border-[#D8CEC3] text-[#49372B] focus:ring-[#B08D62] accent-[#49372B]'
                    : 'border-slate-700 text-indigo-600 focus:ring-indigo-400 bg-slate-800'
                }`}
              />
              <span>Show Orders Pending Empty Pipe Pickup</span>
            </label>
          </div>

          <div className="w-full sm:w-auto sm:ml-auto">
            <ViewModeToggle mode={viewMode} onChange={setViewMode} className="w-full sm:w-auto justify-center" />
          </div>
        </div>
      </div>

      {/* Orders Table / Card View */}
      {viewMode === 'card' ? (
        loading ? (
          <div className={`rounded-xl border p-8 text-center text-xs ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#92714F]' : 'bg-slate-900/90 border-slate-800 text-slate-400'
          }`}>
            Loading sizing orders...
          </div>
        ) : !Array.isArray(orders) || orders.length === 0 ? (
          <div className={`rounded-xl border p-8 text-center text-xs ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#92714F]' : 'bg-slate-900/90 border-slate-800 text-slate-400'
          }`}>
            No sizing orders found matching criteria.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {orders.map((order) => {
              const partyName =
                typeof order.partyId === 'object' && order.partyId !== null
                  ? (order.partyId as any).name
                  : String(order.partyId || '—');
              const pendingBeams = Math.max(0, order.numberOfBeams - order.totalBeamsDelivered);

              return (
                <div
                  key={order._id}
                  className={`rounded-xl border p-4 space-y-3 shadow-sm ${
                    isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        to={`/sizing/orders/${order._id}`}
                        className={`font-bold text-sm hover:underline ${
                          isLight ? 'text-[#49372B]' : 'text-indigo-400'
                        }`}
                      >
                        {order.orderNumber}
                      </Link>
                      <div className={`text-xs font-medium mt-0.5 ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                        {partyName} · <span className={isLight ? 'text-[#6B5B52]' : 'text-slate-400'}>{formatDateDDMMYY(order.orderDate)}</span>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      isLight ? 'bg-[#FAF8F5] text-[#49372B] border-[#D8CEC3]' : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}>
                      {order.status}
                    </span>
                  </div>

                  <div className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>
                    <strong className={isLight ? 'text-[#30251F]' : 'text-white'}>{order.itemName}</strong> · Size {order.pipeSize} · {order.ends} ends · {order.lengthMeters.toLocaleString()} m
                  </div>

                  <div className={`grid grid-cols-3 gap-2 pt-2 border-t text-xs font-mono ${
                    isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                  }`}>
                    <div>
                      <span className={`block text-[10px] font-sans uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Beams</span>
                      <span className="font-bold">{order.totalBeamsDelivered}/{order.numberOfBeams}</span>
                      {pendingBeams > 0 && <span className="block text-[10px] text-emerald-500">{pendingBeams} pend.</span>}
                    </div>
                    <div>
                      <span className={`block text-[10px] font-sans uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Pipes Given</span>
                      <span className="font-bold">{order.totalEmptyPipesIssued}</span>
                    </div>
                    <div>
                      <span className={`block text-[10px] font-sans uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Pipes Ret.</span>
                      <span className="font-bold">{order.totalPipesReturned}</span>
                    </div>
                  </div>

                  <div className={`pt-2 border-t flex items-center justify-end gap-1.5 ${
                    isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                  }`}>
                    <Link
                      to={`/sizing/orders/${order._id}`}
                      title="View Order Details & Timeline"
                      className={`p-1.5 rounded border transition-colors ${
                        isLight ? 'border-[#E6E0D8] text-[#49372B] hover:bg-[#F2EFEB]' : 'border-slate-800 text-slate-400 hover:bg-slate-800'
                      }`}
                    >
                      <Eye className="w-4 h-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => openEditModal(order)}
                      title="Edit Sizing Order"
                      className={`p-1.5 rounded border transition-colors ${
                        isLight ? 'border-[#E6E0D8] text-[#49372B] hover:bg-[#F2EFEB]' : 'border-slate-800 text-slate-400 hover:text-amber-300 hover:bg-slate-800'
                      }`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => exportSingleOrderPDF(order)}
                      title="Download Soda Challan PDF"
                      className={`p-1.5 rounded border transition-colors ${
                        isLight ? 'border-[#E6E0D8] text-[#49372B] hover:bg-[#F2EFEB]' : 'border-slate-800 text-slate-400 hover:bg-slate-800'
                      }`}
                    >
                      <FileDown className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
      <div className={`rounded-xl border overflow-hidden shadow-sm ${
        isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
      }`}>
        <div className="overflow-x-auto">
          <table className={`w-full text-left text-xs ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
            <thead className={`uppercase tracking-wider text-[11px] border-b font-semibold ${
              isLight ? 'bg-[#FAF8F5] text-[#49372B] border-[#E6E0D8]' : 'bg-slate-950/80 text-slate-400 border-slate-800'
            }`}>
              <tr>
                <th className="px-4 py-3">Order # & Date</th>
                <th className="px-4 py-3">Sizing Company</th>
                <th className="px-4 py-3">Specifications</th>
                <th className="px-4 py-3 text-center">Beams</th>
                <th className="px-4 py-3 text-center">Pipes Given</th>
                <th className="px-4 py-3 text-center">Beams Rcvd</th>
                <th className="px-4 py-3 text-center">Pipes Ret.</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isLight ? 'divide-[#E6E0D8]/70' : 'divide-slate-800/60'}`}>
              {loading ? (
                <tr>
                  <td colSpan={9} className={`px-4 py-8 text-center ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                    Loading sizing orders...
                  </td>
                </tr>
              ) : !Array.isArray(orders) || orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className={`px-4 py-8 text-center ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                    No sizing orders found matching criteria.
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const partyName =
                    typeof order.partyId === 'object' && order.partyId !== null
                      ? (order.partyId as any).name
                      : String(order.partyId || '—');
                  const pendingBeams = Math.max(0, order.numberOfBeams - order.totalBeamsDelivered);
                  const pendingPipes = Math.max(0, order.numberOfBeams - order.totalEmptyPipesIssued);

                  return (
                    <tr
                      key={order._id}
                      className={`transition-colors ${
                        isLight ? 'hover:bg-[#FAF8F5]' : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <Link
                          to={`/sizing/orders/${order._id}`}
                          className={`font-bold hover:underline ${
                            isLight ? 'text-[#49372B] hover:text-[#30251F]' : 'text-indigo-400 hover:text-indigo-300'
                          }`}
                        >
                          {order.orderNumber}
                        </Link>
                        <div className={`text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                          {formatDateDDMMYY(order.orderDate)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{partyName}</div>
                        {order.gstNumber && (
                          <div className={`text-[10px] font-mono ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                            GST: {order.gstNumber}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className={`font-medium ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{order.itemName}</div>
                        <div className={`text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                          Size: {order.pipeSize} • Ends: {order.ends} • Width: {order.width}
                        </div>
                        <div className={`text-[10px] font-medium ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`}>
                          {order.lengthMeters.toLocaleString()} m • ₹{order.rate}/m
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{order.numberOfBeams}</span>
                        {pendingBeams > 0 && (
                          <div className={`text-[10px] font-semibold ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                            ({pendingBeams} pend.)
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                          {order.totalEmptyPipesIssued}/{order.numberOfBeams}
                        </span>
                        {pendingPipes > 0 && (
                          <div className={`text-[10px] font-semibold ${isLight ? 'text-amber-800' : 'text-amber-400'}`}>
                            ({pendingPipes} pend.)
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{order.totalBeamsDelivered}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{order.totalPipesReturned}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold border ${getStatusBadge(
                            order.status,
                          )}`}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/sizing/orders/${order._id}`}
                            title="View Order Details & Timeline"
                            className={`p-1.5 rounded border transition-colors ${
                              isLight
                                ? 'border-[#E6E0D8] text-[#49372B] hover:text-[#30251F] hover:bg-[#F2EFEB]'
                                : 'border-slate-800 text-slate-400 hover:text-indigo-300 hover:bg-slate-800'
                            }`}
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEditModal(order)}
                            title="Edit Sizing Order"
                            className={`p-1.5 rounded border transition-colors ${
                              isLight
                                ? 'border-[#E6E0D8] text-[#49372B] hover:text-[#30251F] hover:bg-[#F2EFEB]'
                                : 'border-slate-800 text-slate-400 hover:text-amber-300 hover:bg-slate-800'
                            }`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => exportSingleOrderPDF(order)}
                            title="Download Soda Challan PDF"
                            className={`p-1.5 rounded border transition-colors ${
                              isLight
                                ? 'border-[#E6E0D8] text-[#49372B] hover:text-[#30251F] hover:bg-[#F2EFEB]'
                                : 'border-slate-800 text-slate-400 hover:text-emerald-300 hover:bg-slate-800'
                            }`}
                          >
                            <FileDown className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Create Order Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className={`border rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl ${
            isLight
              ? 'bg-white border-[#E6E0D8] text-[#30251F]'
              : 'bg-slate-900 border-slate-800 text-slate-200'
          }`}>
            <div className={`flex items-center justify-between px-6 py-4 border-b ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
            }`}>
              <h3 className={`text-base font-bold flex items-center gap-2 ${
                isLight ? 'text-[#30251F]' : 'text-white'
              }`}>
                <FileText className={`w-5 h-5 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
                {editingOrderId ? `Edit Sizing Order (${nextOrderNum})` : 'Create New Sizing Order (Soda)'}
              </h3>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className={`p-1.5 rounded-lg transition-colors ${
                  isLight ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#F2EFEB]' : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
              {formError && (
                <div className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
                  isLight
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-red-900/30 border-red-700/50 text-red-200'
                }`}>
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Section A: Party Information */}
              <div className={`p-4 rounded-xl border space-y-3.5 ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-800/40 border-slate-700/60'
              }`}>
                <h4 className={`text-xs font-bold uppercase tracking-wider ${
                  isLight ? 'text-[#49372B]' : 'text-indigo-300'
                }`}>
                  Section A: Party Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${
                      isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                    }`}>
                      Order Number
                    </label>
                    <input
                      type="text"
                      disabled
                      value={nextOrderNum}
                      className={`w-full px-3 py-2 border rounded-lg text-xs font-mono cursor-not-allowed ${
                        isLight
                          ? 'bg-[#F2EFEB] border-[#D8CEC3] text-[#49372B] font-bold'
                          : 'bg-slate-900/80 border-slate-700 text-indigo-300'
                      }`}
                    />
                  </div>
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${
                      isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                    }`}>
                      Order Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.orderDate}
                      onChange={(e) => setFormData({ ...formData, orderDate: e.target.value })}
                      className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 transition-colors ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B] focus:ring-[#B08D62]'
                          : 'bg-slate-800 border-slate-700 text-white focus:ring-indigo-400'
                      }`}
                    />
                  </div>
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${
                      isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                    }`}>
                      Sizing Company <span className="text-red-500">*</span>
                    </label>
                    <select
                      required
                      value={formData.partyId}
                      onChange={(e) => handlePartySelectChange(e.target.value)}
                      className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 transition-colors ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B] focus:ring-[#B08D62]'
                          : 'bg-slate-800 border-slate-700 text-white focus:ring-indigo-400'
                      }`}
                    >
                      <option value="">-- Select Sizing Party --</option>
                      {(Array.isArray(parties) ? parties : []).map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className={`block text-xs font-medium mb-1 ${
                    isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                  }`}>
                    GST Number (Auto-populated, editable)
                  </label>
                  <input
                    type="text"
                    placeholder="GSTIN"
                    value={formData.gstNumber}
                    onChange={(e) => setFormData({ ...formData, gstNumber: e.target.value.toUpperCase() })}
                    className={`w-full px-3 py-2 border rounded-lg text-xs uppercase font-mono focus:outline-none focus:ring-1 transition-colors ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder-[#92714F] focus:border-[#49372B] focus:ring-[#B08D62]'
                        : 'bg-slate-800 border-slate-700 text-white placeholder-slate-500 focus:ring-indigo-400'
                    }`}
                  />
                </div>
              </div>

              {/* Section B: Sizing Specifications */}
              <div className={`p-4 rounded-xl border space-y-3.5 ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-800/40 border-slate-700/60'
              }`}>
                <h4 className={`text-xs font-bold uppercase tracking-wider ${
                  isLight ? 'text-[#49372B]' : 'text-indigo-300'
                }`}>
                  Section B: Sizing Specifications
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${
                      isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                    }`}>
                      Item Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 20/1 Bright Poly, 50D Roto"
                      value={formData.itemName}
                      onChange={(e) => setFormData({ ...formData, itemName: e.target.value })}
                      className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 transition-colors ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder-[#92714F] focus:border-[#49372B] focus:ring-[#B08D62]'
                          : 'bg-slate-800 border-slate-700 text-white placeholder-slate-500 focus:ring-indigo-400'
                      }`}
                    />
                  </div>
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${
                      isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                    }`}>
                      Pipe Size <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 190 CM, 170 CM"
                      value={formData.pipeSize}
                      onChange={(e) => setFormData({ ...formData, pipeSize: e.target.value })}
                      className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 transition-colors ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder-[#92714F] focus:border-[#49372B] focus:ring-[#B08D62]'
                          : 'bg-slate-800 border-slate-700 text-white placeholder-slate-500 focus:ring-indigo-400'
                      }`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${
                      isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                    }`}>
                      Ends (Tar) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      placeholder="e.g. 11300"
                      value={formData.ends}
                      onChange={(e) => setFormData({ ...formData, ends: e.target.value })}
                      className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 transition-colors ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B] focus:ring-[#B08D62]'
                          : 'bg-slate-800 border-slate-700 text-white focus:ring-indigo-400'
                      }`}
                    />
                  </div>
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${
                      isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                    }`}>
                      Width <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 58 inches"
                      value={formData.width}
                      onChange={(e) => setFormData({ ...formData, width: e.target.value })}
                      className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 transition-colors ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B] focus:ring-[#B08D62]'
                          : 'bg-slate-800 border-slate-700 text-white focus:ring-indigo-400'
                      }`}
                    />
                  </div>
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${
                      isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                    }`}>
                      Number of Beams <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      placeholder="e.g. 6"
                      value={formData.numberOfBeams}
                      onChange={(e) => setFormData({ ...formData, numberOfBeams: e.target.value })}
                      className={`w-full px-3 py-2 border rounded-lg text-xs font-bold focus:outline-none focus:ring-1 transition-colors ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#49372B] focus:border-[#49372B] focus:ring-[#B08D62]'
                          : 'bg-slate-800 border-slate-700 text-amber-300 focus:ring-indigo-400'
                      }`}
                    />
                  </div>
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${
                      isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                    }`}>
                      Length (Meters) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      placeholder="e.g. 7500"
                      value={formData.lengthMeters}
                      onChange={(e) => setFormData({ ...formData, lengthMeters: e.target.value })}
                      className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 transition-colors ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B] focus:ring-[#B08D62]'
                          : 'bg-slate-800 border-slate-700 text-white focus:ring-indigo-400'
                      }`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${
                      isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                    }`}>
                      Rate (₹) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      step="0.01"
                      min={0}
                      placeholder="e.g. 1.25"
                      value={formData.rate}
                      onChange={(e) => setFormData({ ...formData, rate: e.target.value })}
                      className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 transition-colors ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B] focus:ring-[#B08D62]'
                          : 'bg-slate-800 border-slate-700 text-white focus:ring-indigo-400'
                      }`}
                    />
                  </div>
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${
                      isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                    }`}>Remarks</label>
                    <input
                      type="text"
                      placeholder="Additional instructions..."
                      value={formData.remarks}
                      onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                      className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 transition-colors ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder-[#92714F] focus:border-[#49372B] focus:ring-[#B08D62]'
                          : 'bg-slate-800 border-slate-700 text-white placeholder-slate-500 focus:ring-indigo-400'
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* Section C: Original Sizing Order Message */}
              <div className={`p-4 rounded-xl border space-y-2 ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-800/40 border-slate-700/60'
              }`}>
                <div className="flex items-center justify-between">
                  <h4 className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                    isLight ? 'text-[#49372B]' : 'text-emerald-300'
                  }`}>
                    <MessageSquare className="w-3.5 h-3.5" />
                    Section C: Original Sizing Order Message (WhatsApp)
                  </h4>
                  <span className={`text-[11px] ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                    Optional • Preserved exactly
                  </span>
                </div>
                <p className={`text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                  Paste the exact message or note received from the sizing party via WhatsApp. Multiline text and formatting are preserved verbatim.
                </p>
                <textarea
                  rows={4}
                  placeholder="Paste WhatsApp message here (e.g. Ozone Textile soda: 20/1 Bright Poly 190 CM 11300 Ends 58 Width 6 Beams 7500 Mtr...)"
                  value={formData.originalMessage}
                  onChange={(e) => setFormData({ ...formData, originalMessage: e.target.value })}
                  className={`w-full px-3 py-2 border rounded-lg text-xs font-mono focus:outline-none focus:ring-1 transition-colors ${
                    isLight
                      ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder-[#92714F] focus:border-[#49372B] focus:ring-[#B08D62]'
                      : 'bg-slate-900 border-slate-700 text-slate-200 placeholder-slate-500 focus:ring-emerald-400'
                  }`}
                />
              </div>

              <div className={`flex justify-end gap-2.5 pt-3 border-t ${
                isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
              }`}>
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    isLight
                      ? 'text-[#49372B] bg-[#F2EFEB] hover:bg-[#E6E0D8] border border-[#D8CEC3]'
                      : 'text-slate-300 bg-slate-800 hover:bg-slate-700'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-5 py-2 text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 shadow-xs ${
                    isLight
                      ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                      : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                  }`}
                >
                  {submitting
                    ? editingOrderId
                      ? 'Saving Changes...'
                      : 'Creating Order...'
                    : editingOrderId
                      ? 'Save Changes'
                      : 'Create Sizing Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SizingOrdersPage;
