import React, { useState, useEffect, useCallback } from 'react';
import {
  FileText,
  Plus,
  Search,
  RefreshCw,
  Eye,
  Edit2,
  Trash2,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { UserRole } from '@/features/auth/types/auth.types';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import { GlobalFooter } from '@/components/common/GlobalFooter';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';
import { GreyDeliveryService } from '../services/grey-delivery.service';
import { SodaFormModal } from '../components/SodaFormModal';
import { SodaDetailModal } from '../components/SodaDetailModal';
import type { GreySoda, GreyPartyOption, SodaDeliveryStatus } from '../types/grey-delivery.types';

export const GreySodaPage: React.FC = () => {
  const { user } = useAuth();
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';

  const canWrite = Boolean(
    user &&
      [UserRole.SUPER_ADMIN, UserRole.FACTORY_ADMIN, UserRole.MANAGER, UserRole.OPERATOR].includes(
        user.role,
      ),
  );
  const canDelete = Boolean(
    user && [UserRole.SUPER_ADMIN, UserRole.FACTORY_ADMIN, UserRole.MANAGER].includes(user.role),
  );

  const [sodas, setSodas] = useState<GreySoda[]>([]);
  const [parties, setParties] = useState<GreyPartyOption[]>([]);
  const [brokers, setBrokers] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalRecords, setTotalRecords] = useState<number>(0);

  // Filters & Sorting
  const [search, setSearch] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [billPartyId, setBillPartyId] = useState<string>('');
  const [deliveryToPartyId, setDeliveryToPartyId] = useState<string>('');
  const [brokerName, setBrokerName] = useState<string>('');
  const [deliveryStatusFilter, setDeliveryStatusFilter] = useState<string>('');
  const [sortOption, setSortOption] = useState<string>('sodaDate:desc');

  // Modals
  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [editingSoda, setEditingSoda] = useState<GreySoda | null>(null);
  const [viewingSoda, setViewingSoda] = useState<GreySoda | null>(null);
  const [deletingSoda, setDeletingSoda] = useState<GreySoda | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  // Quick Delivery Status Modal
  const [statusEditingSoda, setStatusEditingSoda] = useState<GreySoda | null>(null);
  const [quickStatus, setQuickStatus] = useState<SodaDeliveryStatus>('PENDING');
  const [quickDeliveredChallans, setQuickDeliveredChallans] = useState<string>('0');
  const [quickDeliveredAmount, setQuickDeliveredAmount] = useState<string>('0');
  const [savingStatus, setSavingStatus] = useState<boolean>(false);

  const fetchMeta = useCallback(async () => {
    try {
      const [partyList, brokerList] = await Promise.all([
        GreyDeliveryService.getParties(),
        GreyDeliveryService.getBrokers(),
      ]);
      setParties(partyList);
      setBrokers(brokerList);
    } catch {
      // Non-blocking
    }
  }, []);

  const fetchSodas = useCallback(async () => {
    setLoading(true);
    try {
      const [sortBy, sortOrder] = sortOption.split(':') as [
        'sodaDate' | 'totalChallanAmount' | 'createdAt',
        'asc' | 'desc',
      ];
      const res = await GreyDeliveryService.listSodas({
        search: search.trim() || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        billPartyId: billPartyId || undefined,
        deliveryToPartyId: deliveryToPartyId || undefined,
        brokerName: brokerName || undefined,
        deliveryStatus:
          deliveryStatusFilter === 'PENDING' ||
          deliveryStatusFilter === 'PARTIAL' ||
          deliveryStatusFilter === 'DELIVERED'
            ? (deliveryStatusFilter as SodaDeliveryStatus)
            : undefined,
        sortBy,
        sortOrder,
        page,
        limit: 25,
      });
      setSodas(res.items);
      setTotalPages(res.pagination.pages);
      setTotalRecords(res.pagination.total);
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  }, [search, startDate, endDate, billPartyId, deliveryToPartyId, brokerName, deliveryStatusFilter, sortOption, page, t]);

  useEffect(() => {
    void fetchMeta();
  }, [fetchMeta]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchSodas();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchSodas]);

  const handleResetFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
    setBillPartyId('');
    setDeliveryToPartyId('');
    setBrokerName('');
    setDeliveryStatusFilter('');
    setSortOption('sodaDate:desc');
    setPage(1);
  };

  const handleSaved = () => {
    void fetchSodas();
    void fetchMeta();
  };

  const handleConfirmDelete = async () => {
    if (!deletingSoda) return;
    setDeleting(true);
    try {
      await GreyDeliveryService.deleteSoda(deletingSoda._id);
      toast.success(t('greyDelivery.deletedSuccess'));
      setDeletingSoda(null);
      void fetchSodas();
      void fetchMeta();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setDeleting(false);
    }
  };

  const openStatusModal = (soda: GreySoda) => {
    if (!canWrite) return;
    setStatusEditingSoda(soda);
    setQuickStatus(soda.deliveryStatus || 'PENDING');
    setQuickDeliveredChallans(String(soda.deliveredChallans ?? 0));
    setQuickDeliveredAmount(String(soda.deliveredAmount ?? 0));
  };

  const handleSaveQuickStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusEditingSoda) return;

    let delChallans = 0;
    let delAmount = 0;

    if (quickStatus === 'DELIVERED') {
      delChallans = statusEditingSoda.numberOfChallans;
      delAmount = Number(statusEditingSoda.totalChallanAmount);
    } else if (quickStatus === 'PARTIAL') {
      delChallans = parseInt(quickDeliveredChallans || '0', 10);
      delAmount = parseFloat(quickDeliveredAmount || '0');
      if (
        Number.isNaN(delChallans) ||
        delChallans < 0 ||
        delChallans > statusEditingSoda.numberOfChallans
      ) {
        toast.error(t('greyDelivery.validation.deliveredChallansInvalid'));
        return;
      }
      if (
        Number.isNaN(delAmount) ||
        delAmount < 0 ||
        delAmount > Number(statusEditingSoda.totalChallanAmount)
      ) {
        toast.error(t('greyDelivery.validation.deliveredAmountInvalid'));
        return;
      }
      if (delChallans <= 0 && delAmount <= 0) {
        toast.error(t('greyDelivery.validation.partialRequired'));
        return;
      }
    }

    setSavingStatus(true);
    try {
      const updated = await GreyDeliveryService.updateDeliveryStatus(
        statusEditingSoda._id,
        quickStatus,
        delChallans,
        delAmount,
      );
      setSodas((prev) => prev.map((s) => (s._id === statusEditingSoda._id ? updated : s)));
      toast.success(t('greyDelivery.statusUpdatedSuccess'));
      setStatusEditingSoda(null);
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setSavingStatus(false);
    }
  };

  const hasActiveFilters = Boolean(
    search ||
      startDate ||
      endDate ||
      billPartyId ||
      deliveryToPartyId ||
      brokerName ||
      deliveryStatusFilter ||
      sortOption !== 'sodaDate:desc',
  );

  const selectClass = `text-xs rounded-lg border px-2.5 py-2 focus:outline-none ${
    isLight
      ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
      : 'bg-slate-900 border-slate-700 text-slate-200 focus:border-[#B08D62]'
  }`;

  return (
    <div className={`flex-1 flex flex-col min-w-0 ${isLight ? 'bg-[#F7F5F0] text-[#30251F]' : 'bg-slate-950 text-slate-100'}`}>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 space-y-5">
        {/* Header & Filters Card */}
        <div
          className={`rounded-xl border p-4 sm:p-5 space-y-4 shadow-xs ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/80 border-slate-800'
          }`}
        >
          {/* Row 1: Title & New Soda Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span
                  className={`p-2 rounded-lg border ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#49372B]'
                      : 'bg-[#B08D62]/15 border-[#B08D62]/30 text-[#B08D62]'
                  }`}
                >
                  <FileText size={18} />
                </span>
                <div>
                  <h1 className={`text-xl font-bold tracking-tight ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                    {t('greyDelivery.title')}
                  </h1>
                  <p className={`text-xs mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                    {t('greyDelivery.subtitle')}
                  </p>
                </div>
              </div>
            </div>

            {canWrite && (
              <button
                type="button"
                onClick={() => {
                  setEditingSoda(null);
                  setFormOpen(true);
                }}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold shadow-sm transition-colors shrink-0 ${
                  isLight
                    ? 'bg-[#49372B] hover:bg-[#3a2b22] text-white'
                    : 'bg-[#B08D62] hover:bg-[#9c7a52] text-slate-950 font-bold'
                }`}
              >
                <Plus size={15} />
                <span>{t('greyDelivery.newSoda')}</span>
              </button>
            )}
          </div>

          {/* Row 2: Search & Filter Toolbar */}
          <div className={`pt-3 border-t flex flex-wrap items-center gap-2.5 ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
            <div className="relative flex-1 min-w-[200px]">
              <Search
                size={14}
                className={`absolute left-3 top-1/2 -translate-y-1/2 ${
                  isLight ? 'text-[#8A786E]' : 'text-slate-400'
                }`}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t('greyDelivery.searchPlaceholder')}
                className={`w-full pl-8 pr-3 py-2 text-xs rounded-lg border focus:outline-none ${
                  isLight
                    ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] focus:border-[#49372B] focus:bg-white'
                    : 'bg-slate-900 border-slate-700 text-slate-100 focus:border-[#B08D62]'
                }`}
              />
            </div>

            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
                isLight ? 'bg-[#FAF8F5] border-[#D8CEC3]' : 'bg-slate-950/60 border-slate-800'
              }`}
            >
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-xs py-1 focus:outline-none"
                title={t('common.fromDate')}
              />
              <span className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>–</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-xs py-1 focus:outline-none"
                title={t('common.toDate')}
              />
            </div>

            <select
              value={billPartyId}
              onChange={(e) => {
                setBillPartyId(e.target.value);
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="">{t('greyDelivery.allBillParties')}</option>
              {parties.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={deliveryToPartyId}
              onChange={(e) => {
                setDeliveryToPartyId(e.target.value);
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="">{t('greyDelivery.allDeliveryParties')}</option>
              {parties.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={brokerName}
              onChange={(e) => {
                setBrokerName(e.target.value);
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="">{t('greyDelivery.allBrokers')}</option>
              {brokers.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              value={deliveryStatusFilter}
              onChange={(e) => {
                setDeliveryStatusFilter(e.target.value);
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="">{t('greyDelivery.allStatuses')}</option>
              <option value="PENDING">{t('greyDelivery.statusNotDelivered')}</option>
              <option value="PARTIAL">{t('greyDelivery.statusPartial')}</option>
              <option value="DELIVERED">{t('greyDelivery.statusDelivered')}</option>
            </select>

            <select
              value={sortOption}
              onChange={(e) => {
                setSortOption(e.target.value);
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="sodaDate:desc">{t('greyDelivery.sortDateDesc')}</option>
              <option value="sodaDate:asc">{t('greyDelivery.sortDateAsc')}</option>
              <option value="totalChallanAmount:desc">{t('greyDelivery.sortAmountDesc')}</option>
              <option value="totalChallanAmount:asc">{t('greyDelivery.sortAmountAsc')}</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                  isLight
                    ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#49372B] hover:bg-[#F2EFEB]'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                <RefreshCw size={13} />
                <span>{t('common.reset')}</span>
              </button>
            )}

            <ViewModeToggle mode={viewMode} onChange={setViewMode} />
          </div>
        </div>

        {/* Listing Table / Card View */}
        <div
          className={`rounded-xl border overflow-hidden shadow-xs ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
          }`}
        >
          {viewMode === 'card' ? (
            loading ? (
              <div className="px-4 py-12 text-center text-xs">
                <Loader2
                  size={22}
                  className={`animate-spin mx-auto mb-2 ${isLight ? 'text-[#92714F]' : 'text-[#B08D62]'}`}
                />
                <span className={isLight ? 'text-[#6B5B52]' : 'text-slate-400'}>{t('common.loading')}</span>
              </div>
            ) : sodas.length === 0 ? (
              <div className={`px-4 py-12 text-center text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                {t('greyDelivery.noSodas')}
              </div>
            ) : (
              <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {sodas.map((soda) => (
                  <div
                    key={soda._id}
                    className={`rounded-xl border p-4 space-y-3 shadow-xs ${
                      isLight ? 'bg-[#FAF8F5]/60 border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <button
                          type="button"
                          onClick={() => setViewingSoda(soda)}
                          className={`font-mono font-bold text-sm hover:underline ${
                            isLight ? 'text-[#49372B]' : 'text-[#B08D62]'
                          }`}
                        >
                          {soda.sodaNumber}
                        </button>
                        <div className={`text-[11px] font-mono ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                          {formatDateDDMMYY(soda.sodaDate)} {soda.brokerName ? `· Broker: ${soda.brokerName}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canWrite}
                        onClick={() => openStatusModal(soda)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors ${
                          soda.deliveryStatus === 'DELIVERED'
                            ? isLight
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                            : soda.deliveryStatus === 'PARTIAL'
                              ? isLight
                                ? 'bg-sky-50 border-sky-300 text-sky-800'
                                : 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                              : isLight
                                ? 'bg-amber-50 border-amber-300 text-amber-900'
                                : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                        }`}
                      >
                        {soda.deliveryStatus === 'DELIVERED'
                          ? t('greyDelivery.statusDelivered')
                          : soda.deliveryStatus === 'PARTIAL'
                            ? `${t('greyDelivery.statusPartial')} (${soda.deliveredChallans}/${soda.numberOfChallans})`
                            : t('greyDelivery.statusNotDelivered')}
                      </button>
                    </div>

                    <div className="text-xs space-y-1">
                      <div>
                        <span className={isLight ? 'text-[#8A786E]' : 'text-slate-500'}>Bill: </span>
                        <span className="font-semibold">{soda.billPartyName}</span>
                      </div>
                      <div>
                        <span className={isLight ? 'text-[#8A786E]' : 'text-slate-500'}>Deliver To: </span>
                        <span className="font-medium">{soda.deliveryToPartyName}</span>
                      </div>
                    </div>

                    <div
                      className={`grid grid-cols-3 gap-2 pt-2 border-t text-xs font-mono ${
                        isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                      }`}
                    >
                      <div>
                        <span className={`block text-[10px] font-sans uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                          Rate
                        </span>
                        <span>₹{Number(soda.rate).toLocaleString('en-IN')} +{soda.gstPercentage}%</span>
                      </div>
                      <div>
                        <span className={`block text-[10px] font-sans uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                          Challans
                        </span>
                        <span className="font-semibold">
                          {soda.deliveryStatus === 'PARTIAL'
                            ? `${soda.deliveredChallans} / ${soda.numberOfChallans}`
                            : soda.numberOfChallans}
                        </span>
                      </div>
                      <div>
                        <span className={`block text-[10px] font-sans uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                          Total
                        </span>
                        <span className={`font-bold block ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}>
                          {Number(soda.totalChallanAmount).toLocaleString('en-IN')} Mtrs
                        </span>
                        {soda.deliveryStatus === 'PARTIAL' && (
                          <span className={`block text-[10px] font-semibold ${isLight ? 'text-sky-700' : 'text-sky-400'}`}>
                            Del: {Number(soda.deliveredAmount).toLocaleString('en-IN')} Mtrs
                          </span>
                        )}
                      </div>
                    </div>

                    <div
                      className={`pt-2 border-t flex items-center justify-between gap-2 ${
                        isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                      }`}
                    >
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          soda.paymentTerms === '2_PERCENT_LESS'
                            ? isLight
                              ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                              : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                            : isLight
                              ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#6B5B52]'
                              : 'bg-slate-800 border-slate-700 text-slate-300'
                        }`}
                      >
                        {soda.paymentTerms}
                      </span>

                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingSoda(soda)}
                          className={`p-1.5 rounded-md transition-colors ${
                            isLight
                              ? 'text-[#6B5B52] hover:bg-[#F2EFEB] hover:text-[#49372B]'
                              : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                          }`}
                          title={t('common.view')}
                        >
                          <Eye size={14} />
                        </button>
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSoda(soda);
                              setFormOpen(true);
                            }}
                            className={`p-1.5 rounded-md transition-colors ${
                              isLight
                                ? 'text-[#92714F] hover:bg-[#F2EFEB] hover:text-[#49372B]'
                                : 'text-slate-400 hover:bg-slate-800 hover:text-[#B08D62]'
                            }`}
                            title={t('common.edit')}
                          >
                            <Edit2 size={14} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeletingSoda(soda)}
                            className="p-1.5 rounded-md text-rose-500 hover:bg-rose-500/10 transition-colors"
                            title={t('common.delete')}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead
                className={`border-b uppercase tracking-wider font-semibold text-[11px] ${
                  isLight
                    ? 'bg-[#F2EFEB] border-[#E6E0D8] text-[#6B5B52]'
                    : 'bg-slate-950/60 border-slate-800 text-slate-400'
                }`}
              >
                <tr>
                  <th className="px-4 py-3">{t('greyDelivery.sodaNumber')}</th>
                  <th className="px-4 py-3">{t('greyDelivery.sodaDate')}</th>
                  <th className="px-4 py-3">{t('greyDelivery.billParty')}</th>
                  <th className="px-4 py-3">{t('greyDelivery.deliveryTo')}</th>
                  <th className="px-4 py-3 text-right">{t('greyDelivery.rate')}</th>
                  <th className="px-4 py-3 text-center">{t('greyDelivery.numberOfChallans')}</th>
                  <th className="px-4 py-3 text-right">{t('greyDelivery.totalChallanAmount')}</th>
                  <th className="px-4 py-3 text-center">{t('greyDelivery.paymentTerms')}</th>
                  <th className="px-4 py-3">{t('greyDelivery.brokerName')}</th>
                  <th className="px-4 py-3 text-center">{t('greyDelivery.deliveryStatus')}</th>
                  <th className="px-4 py-3">{t('greyDelivery.createdDate')}</th>
                  <th className="px-4 py-3 text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/70'}`}>
                {loading ? (
                  <tr>
                    <td colSpan={12} className="px-4 py-12 text-center">
                      <Loader2
                        size={22}
                        className={`animate-spin mx-auto mb-2 ${isLight ? 'text-[#92714F]' : 'text-[#B08D62]'}`}
                      />
                      <span className={isLight ? 'text-[#6B5B52]' : 'text-slate-400'}>
                        {t('common.loading')}
                      </span>
                    </td>
                  </tr>
                ) : sodas.length === 0 ? (
                  <tr>
                    <td colSpan={12} className={`px-4 py-12 text-center ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                      {t('greyDelivery.noSodas')}
                    </td>
                  </tr>
                ) : (
                  sodas.map((soda) => (
                    <tr
                      key={soda._id}
                      className={`transition-colors ${
                        isLight ? 'hover:bg-[#FAF8F5]' : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="px-4 py-3 font-mono font-bold whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setViewingSoda(soda)}
                          className={`hover:underline ${isLight ? 'text-[#49372B]' : 'text-[#B08D62]'}`}
                        >
                          {soda.sodaNumber}
                        </button>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono">
                        {formatDateDDMMYY(soda.sodaDate)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{soda.billPartyName}</div>
                        {soda.billPartyGST && (
                          <div className={`text-[10px] font-mono ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                            {soda.billPartyGST}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{soda.deliveryToPartyName}</div>
                        {soda.deliveryToGST && (
                          <div className={`text-[10px] font-mono ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                            {soda.deliveryToGST}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono whitespace-nowrap">
                        ₹{Number(soda.rate).toLocaleString('en-IN')}
                        <span className={`text-[10px] ml-1 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                          +{soda.gstPercentage}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-mono font-semibold">
                        {soda.deliveryStatus === 'PARTIAL' ? (
                          <span className={isLight ? 'text-sky-700' : 'text-sky-400'}>
                            {soda.deliveredChallans} / {soda.numberOfChallans}
                          </span>
                        ) : (
                          soda.numberOfChallans
                        )}
                      </td>
                      <td className={`px-4 py-3 text-right font-mono font-bold whitespace-nowrap ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}>
                        <div>{Number(soda.totalChallanAmount).toLocaleString('en-IN')} Mtrs</div>
                        {soda.deliveryStatus === 'PARTIAL' && (
                          <div className={`text-[10px] font-semibold ${isLight ? 'text-sky-700' : 'text-sky-400'}`}>
                            Del: {Number(soda.deliveredAmount).toLocaleString('en-IN')} Mtrs
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            soda.paymentTerms === '2_PERCENT_LESS'
                              ? isLight
                                ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                                : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                              : isLight
                                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B]'
                                : 'bg-slate-800 border-slate-700 text-slate-300'
                          }`}
                        >
                          {soda.paymentTerms === '2_PERCENT_LESS'
                            ? t('greyDelivery.twoPercentLess')
                            : t('greyDelivery.net')}
                        </span>
                      </td>
                      <td className="px-4 py-3">{soda.brokerName || '—'}</td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <button
                          type="button"
                          disabled={!canWrite}
                          onClick={() => openStatusModal(soda)}
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
                            soda.deliveryStatus === 'DELIVERED'
                              ? isLight
                                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857] hover:bg-[#D1FAE5]'
                                : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
                              : soda.deliveryStatus === 'PARTIAL'
                                ? isLight
                                  ? 'bg-sky-50 border-sky-200 text-sky-800 hover:bg-sky-100'
                                  : 'bg-sky-500/15 border-sky-500/30 text-sky-300 hover:bg-sky-500/25'
                                : isLight
                                  ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309] hover:bg-[#FEF3C7]'
                                  : 'bg-amber-500/15 border-amber-500/30 text-amber-300 hover:bg-amber-500/25'
                          } ${canWrite ? 'cursor-pointer' : 'cursor-default'}`}
                          title={canWrite ? t('greyDelivery.updateDeliveryStatus') : undefined}
                        >
                          {soda.deliveryStatus === 'DELIVERED'
                            ? t('greyDelivery.statusDelivered')
                            : soda.deliveryStatus === 'PARTIAL'
                              ? `${t('greyDelivery.statusPartial')} (${soda.deliveredChallans}/${soda.numberOfChallans})`
                              : t('greyDelivery.statusNotDelivered')}
                        </button>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">
                        {formatDateDDMMYY(soda.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingSoda(soda)}
                            className={`p-1.5 rounded-md transition-colors ${
                              isLight
                                ? 'text-[#6B5B52] hover:bg-[#F2EFEB] hover:text-[#49372B]'
                                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                            }`}
                            title={t('common.view')}
                          >
                            <Eye size={14} />
                          </button>
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSoda(soda);
                                setFormOpen(true);
                              }}
                              className={`p-1.5 rounded-md transition-colors ${
                                isLight
                                  ? 'text-[#92714F] hover:bg-[#F2EFEB] hover:text-[#49372B]'
                                  : 'text-slate-400 hover:bg-slate-800 hover:text-[#B08D62]'
                              }`}
                              title={t('common.edit')}
                            >
                              <Edit2 size={14} />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeletingSoda(soda)}
                              className="p-1.5 rounded-md text-rose-500 hover:bg-rose-500/10 transition-colors"
                              title={t('common.delete')}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div
              className={`px-4 py-3 border-t flex items-center justify-between text-xs ${
                isLight ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#6B5B52]' : 'border-slate-800 bg-slate-950/50 text-slate-400'
              }`}
            >
              <span>
                {totalRecords} records • Page {page} / {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className={`px-3 py-1 rounded border disabled:opacity-40 ${
                    isLight ? 'bg-white border-[#D8CEC3]' : 'bg-slate-900 border-slate-700'
                  }`}
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className={`px-3 py-1 rounded border disabled:opacity-40 ${
                    isLight ? 'bg-white border-[#D8CEC3]' : 'bg-slate-900 border-slate-700'
                  }`}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      <GlobalFooter className="mt-auto" />

      {/* Create / Edit Modal */}
      <SodaFormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingSoda(null);
        }}
        onSaved={handleSaved}
        onPartyCreated={(newParty) => {
          setParties((prev) => {
            if (prev.some((p) => p._id === newParty._id)) return prev;
            return [...prev, newParty].sort((a, b) => a.name.localeCompare(b.name));
          });
        }}
        onBrokerAdded={(newBroker) => {
          setBrokers((prev) => {
            if (prev.some((b) => b.toLowerCase() === newBroker.toLowerCase())) return prev;
            return [...prev, newBroker].sort((a, b) => a.localeCompare(b));
          });
        }}
        parties={parties}
        brokers={brokers}
        editingSoda={editingSoda}
      />

      {/* Detail Modal */}
      <SodaDetailModal
        soda={viewingSoda}
        onClose={() => setViewingSoda(null)}
        canEdit={canWrite}
        onEdit={(soda) => {
          setEditingSoda(soda);
          setFormOpen(true);
        }}
      />

      {/* Quick Delivery Status Update Modal */}
      {statusEditingSoda && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
          <form
            onSubmit={handleSaveQuickStatus}
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4 ${
              isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
            }`}
          >
            <div>
              <h3 className={`text-sm font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                {t('greyDelivery.updateDeliveryStatus')}
              </h3>
              <p className={`text-xs font-mono mt-0.5 ${isLight ? 'text-[#92714F]' : 'text-[#B08D62]'}`}>
                {statusEditingSoda.sodaNumber} • {statusEditingSoda.numberOfChallans} Challans ({Number(statusEditingSoda.totalChallanAmount).toLocaleString('en-IN')} Mtrs)
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['PENDING', 'PARTIAL', 'DELIVERED'] as SodaDeliveryStatus[]).map((st) => {
                const active = quickStatus === st;
                const activeClasses =
                  st === 'DELIVERED'
                    ? isLight
                      ? 'bg-[#ECFDF5] border-[#10B981] text-[#047857]'
                      : 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                    : st === 'PARTIAL'
                      ? isLight
                        ? 'bg-sky-50 border-sky-500 text-sky-800'
                        : 'bg-sky-500/20 border-sky-500 text-sky-300'
                      : isLight
                        ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#B45309]'
                        : 'bg-amber-500/20 border-amber-500 text-amber-300';
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setQuickStatus(st);
                      if (st === 'PENDING') {
                        setQuickDeliveredChallans('0');
                        setQuickDeliveredAmount('0');
                      } else if (st === 'DELIVERED') {
                        setQuickDeliveredChallans(String(statusEditingSoda.numberOfChallans));
                        setQuickDeliveredAmount(String(statusEditingSoda.totalChallanAmount));
                      }
                    }}
                    className={`py-2 px-2 rounded-lg border text-xs font-semibold transition-colors ${
                      active
                        ? activeClasses
                        : isLight
                          ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#6B5B52]'
                          : 'bg-slate-800 border-slate-700 text-slate-400'
                    }`}
                  >
                    {st === 'DELIVERED'
                      ? t('greyDelivery.statusDelivered')
                      : st === 'PARTIAL'
                        ? t('greyDelivery.statusPartial')
                        : t('greyDelivery.statusNotDelivered')}
                  </button>
                );
              })}
            </div>

            {quickStatus === 'PARTIAL' && (
              <div
                className={`p-3 rounded-lg border space-y-3 ${
                  isLight ? 'bg-sky-50/70 border-sky-200' : 'bg-sky-950/30 border-sky-500/30'
                }`}
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={`block text-[11px] font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                      {t('greyDelivery.deliveredChallans')}
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      max={statusEditingSoda.numberOfChallans}
                      value={quickDeliveredChallans}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuickDeliveredChallans(val);
                        const count = parseInt(val || '0', 10);
                        const perChallan = Number(statusEditingSoda.challanAmount) || 0;
                        if (!Number.isNaN(count) && count >= 0) {
                          setQuickDeliveredAmount(String(Math.round(count * perChallan * 100) / 100));
                        }
                      }}
                      className={`w-full text-xs rounded-lg border px-2.5 py-2 font-mono focus:outline-none ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                          : 'bg-slate-900 border-slate-700 text-white focus:border-[#B08D62]'
                      }`}
                      disabled={savingStatus}
                    />
                  </div>
                  <div>
                    <label className={`block text-[11px] font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                      {t('greyDelivery.deliveredAmount')}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max={Number(statusEditingSoda.totalChallanAmount)}
                      value={quickDeliveredAmount}
                      onChange={(e) => setQuickDeliveredAmount(e.target.value)}
                      className={`w-full text-xs rounded-lg border px-2.5 py-2 font-mono focus:outline-none ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                          : 'bg-slate-900 border-slate-700 text-white focus:border-[#B08D62]'
                      }`}
                      disabled={savingStatus}
                    />
                  </div>
                </div>
                <div className={`text-[11px] font-mono flex items-center justify-between pt-1.5 border-t ${isLight ? 'border-sky-200 text-sky-900' : 'border-sky-500/20 text-sky-300'}`}>
                  <span>
                    {t('greyDelivery.remaining')}:{' '}
                    <strong>
                      {Math.max(0, statusEditingSoda.numberOfChallans - (parseInt(quickDeliveredChallans || '0', 10) || 0))}
                    </strong>{' '}
                    Challans
                  </span>
                  <span>
                    <strong>
                      {Math.max(0, Math.round((Number(statusEditingSoda.totalChallanAmount) - (parseFloat(quickDeliveredAmount || '0') || 0)) * 100) / 100).toLocaleString('en-IN')}
                    </strong>{' '}
                    Mtrs
                  </span>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={savingStatus}
                onClick={() => setStatusEditingSoda(null)}
                className={`px-4 py-2 rounded-lg border text-xs font-semibold ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#6B5B52] hover:bg-[#FAF8F5]'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={savingStatus}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-60 ${
                  isLight ? 'bg-[#49372B] hover:bg-[#30251F]' : 'bg-[#B08D62] hover:bg-[#92714F] text-slate-950'
                }`}
              >
                {savingStatus && <Loader2 size={13} className="animate-spin" />}
                <span>{t('common.save')}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingSoda && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
          <div
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4 ${
              isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-full bg-rose-500/15 text-rose-500">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className={`text-sm font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                  {t('greyDelivery.deleteTitle')}
                </h3>
                <p className={`text-xs font-mono ${isLight ? 'text-[#92714F]' : 'text-[#B08D62]'}`}>
                  {deletingSoda.sodaNumber} • {deletingSoda.billPartyName}
                </p>
              </div>
            </div>

            <p className={`text-xs leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>
              {t('greyDelivery.deleteConfirm')}
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeletingSoda(null)}
                className={`px-4 py-2 rounded-lg border text-xs font-semibold ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#6B5B52] hover:bg-[#FAF8F5]'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold disabled:opacity-60"
              >
                {deleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                <span>{t('common.delete')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

