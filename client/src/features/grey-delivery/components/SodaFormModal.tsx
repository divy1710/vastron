import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Save,
  Calendar,
  MapPin,
  IndianRupee,
  UserCheck,
  MessageSquareText,
  AlertCircle,
  Loader2,
  Calculator,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { GreyDeliveryService } from '../services/grey-delivery.service';
import { SearchablePartySelect } from './SearchablePartySelect';
import { SearchableBrokerSelect } from './SearchableBrokerSelect';
import { QuickCreatePartyModal } from './QuickCreatePartyModal';
import type {
  GreySoda,
  GreyPartyOption,
  DeliveryAddressType,
  SodaPaymentTerms,
  SodaDeliveryStatus,
} from '../types/grey-delivery.types';

interface SodaFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (soda: GreySoda) => void;
  onPartyCreated?: (party: GreyPartyOption) => void;
  onBrokerAdded?: (brokerName: string) => void;
  parties: GreyPartyOption[];
  brokers: string[];
  editingSoda?: GreySoda | null;
}

const GST_PRESETS = [0, 5, 12, 18, 28];

function formatPartyAddress(party: GreyPartyOption | null): string {
  if (!party) return '';
  return [party.address, party.city, party.state, party.pincode]
    .map((p) => (p ? String(p).trim() : ''))
    .filter(Boolean)
    .join(', ');
}

function getTodayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const SodaFormModal: React.FC<SodaFormModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  onPartyCreated,
  onBrokerAdded,
  parties,
  brokers,
  editingSoda,
}) => {
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';

  const [sodaDate, setSodaDate] = useState<string>(getTodayDateString());
  const [billPartyId, setBillPartyId] = useState<string>('');
  const [billPartyGST, setBillPartyGST] = useState<string>('');
  const [billPartyAddress, setBillPartyAddress] = useState<string>('');

  const [deliveryToPartyId, setDeliveryToPartyId] = useState<string>('');
  const [deliveryToGST, setDeliveryToGST] = useState<string>('');
  const [deliveryAddressType, setDeliveryAddressType] =
    useState<DeliveryAddressType>('SAME_AS_BILL_PARTY');
  const [deliveryAddress, setDeliveryAddress] = useState<string>('');

  const [rate, setRate] = useState<string>('');
  const [gstPercentage, setGstPercentage] = useState<string>('5');
  const [challanAmount, setChallanAmount] = useState<string>('');
  const [numberOfChallans, setNumberOfChallans] = useState<string>('1');
  const [paymentTerms, setPaymentTerms] = useState<SodaPaymentTerms>('NET');
  const [deliveryStatus, setDeliveryStatus] = useState<SodaDeliveryStatus>('PENDING');
  const [deliveredChallans, setDeliveredChallans] = useState<string>('0');
  const [deliveredAmount, setDeliveredAmount] = useState<string>('0');

  const [brokerName, setBrokerName] = useState<string>('');
  const [originalSodaMessage, setOriginalSodaMessage] = useState<string>('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState<boolean>(false);
  const [quickCreateTarget, setQuickCreateTarget] = useState<'BILL' | 'DELIVERY' | null>(null);
  const [quickCreateInitialName, setQuickCreateInitialName] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setConfirmCloseOpen(false);
    setIsDirty(false);

    if (editingSoda) {
      const dateIso = editingSoda.sodaDate
        ? new Date(editingSoda.sodaDate).toISOString().split('T')[0]!
        : getTodayDateString();
      setSodaDate(dateIso);
      setBillPartyId(editingSoda.billPartyId || '');
      setBillPartyGST(editingSoda.billPartyGST || '');
      setBillPartyAddress(editingSoda.billPartyAddress || '');
      setDeliveryToPartyId(editingSoda.deliveryToPartyId || '');
      setDeliveryToGST(editingSoda.deliveryToGST || '');
      setDeliveryAddressType(editingSoda.deliveryAddressType || 'SAME_AS_BILL_PARTY');
      setDeliveryAddress(editingSoda.deliveryAddress || '');
      setRate(String(editingSoda.rate ?? ''));
      setGstPercentage(String(editingSoda.gstPercentage ?? 5));
      setChallanAmount(String(editingSoda.challanAmount ?? ''));
      setNumberOfChallans(String(editingSoda.numberOfChallans ?? 1));
      setPaymentTerms(editingSoda.paymentTerms || 'NET');
      setDeliveryStatus(editingSoda.deliveryStatus || 'PENDING');
      setDeliveredChallans(String(editingSoda.deliveredChallans ?? 0));
      setDeliveredAmount(String(editingSoda.deliveredAmount ?? 0));
      setBrokerName(editingSoda.brokerName || '');
      setOriginalSodaMessage(editingSoda.originalSodaMessage ?? '');
    } else {
      setSodaDate(getTodayDateString());
      setBillPartyId('');
      setBillPartyGST('');
      setBillPartyAddress('');
      setDeliveryToPartyId('');
      setDeliveryToGST('');
      setDeliveryAddressType('SAME_AS_BILL_PARTY');
      setDeliveryAddress('');
      setRate('');
      setGstPercentage('5');
      setChallanAmount('');
      setNumberOfChallans('1');
      setPaymentTerms('NET');
      setDeliveryStatus('PENDING');
      setDeliveredChallans('0');
      setDeliveredAmount('0');
      setBrokerName('');
      setOriginalSodaMessage('');
    }
  }, [isOpen, editingSoda]);

  const totalChallanAmount = useMemo(() => {
    const amt = parseFloat(challanAmount);
    const count = parseInt(numberOfChallans, 10);
    if (Number.isNaN(amt) || Number.isNaN(count) || amt < 0 || count < 0) return 0;
    return Math.round(amt * count * 100) / 100;
  }, [challanAmount, numberOfChallans]);

  const handleBillPartySelect = (party: GreyPartyOption | null) => {
    setIsDirty(true);
    if (!party) {
      setBillPartyId('');
      setBillPartyGST('');
      setBillPartyAddress('');
      return;
    }
    setBillPartyId(party._id);
    setBillPartyGST((party.gstin || '').toUpperCase());
    const fullAddr = formatPartyAddress(party);
    setBillPartyAddress(fullAddr);
    if (deliveryAddressType === 'SAME_AS_BILL_PARTY') {
      setDeliveryAddress(fullAddr);
    }
    if (errors.billPartyId) setErrors((p) => ({ ...p, billPartyId: '' }));
  };

  const handleDeliveryToSelect = (party: GreyPartyOption | null) => {
    setIsDirty(true);
    if (!party) {
      setDeliveryToPartyId('');
      setDeliveryToGST('');
      return;
    }
    setDeliveryToPartyId(party._id);
    setDeliveryToGST((party.gstin || '').toUpperCase());
    if (errors.deliveryToPartyId) setErrors((p) => ({ ...p, deliveryToPartyId: '' }));
  };

  const handleAttemptClose = () => {
    if (submitting) return;
    if (isDirty) {
      setConfirmCloseOpen(true);
    } else {
      onClose();
    }
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!sodaDate) errs.sodaDate = t('greyDelivery.validation.sodaDateRequired');
    if (!billPartyId) errs.billPartyId = t('greyDelivery.validation.billPartyRequired');
    if (!deliveryToPartyId) errs.deliveryToPartyId = t('greyDelivery.validation.deliveryToRequired');
    if (deliveryAddressType === 'DIFFERENT' && !deliveryAddress.trim()) {
      errs.deliveryAddress = t('greyDelivery.validation.deliveryAddressRequired');
    }

    const rateNum = parseFloat(rate);
    if (rate === '' || Number.isNaN(rateNum) || rateNum < 0) {
      errs.rate = t('greyDelivery.validation.rateInvalid');
    }

    const gstNum = parseFloat(gstPercentage);
    if (gstPercentage === '' || Number.isNaN(gstNum) || gstNum < 0 || gstNum > 100) {
      errs.gstPercentage = t('greyDelivery.validation.gstInvalid');
    }

    const challanAmtNum = parseFloat(challanAmount);
    if (challanAmount === '' || Number.isNaN(challanAmtNum) || challanAmtNum < 0) {
      errs.challanAmount = t('greyDelivery.validation.challanAmountInvalid');
    }

    const challansCount = Number(numberOfChallans);
    if (
      !numberOfChallans ||
      Number.isNaN(challansCount) ||
      !Number.isInteger(challansCount) ||
      challansCount < 1
    ) {
      errs.numberOfChallans = t('greyDelivery.validation.challansInvalid');
    }

    if (deliveryStatus === 'PARTIAL') {
      const delChallansNum = Number(deliveredChallans || '0');
      const delAmountNum = parseFloat(deliveredAmount || '0');
      if (
        Number.isNaN(delChallansNum) ||
        !Number.isInteger(delChallansNum) ||
        delChallansNum < 0 ||
        (!Number.isNaN(challansCount) && delChallansNum > challansCount)
      ) {
        errs.deliveredChallans = t('greyDelivery.validation.deliveredChallansInvalid');
      }
      if (
        Number.isNaN(delAmountNum) ||
        delAmountNum < 0 ||
        delAmountNum > totalChallanAmount
      ) {
        errs.deliveredAmount = t('greyDelivery.validation.deliveredAmountInvalid');
      }
      if (!errs.deliveredChallans && !errs.deliveredAmount && delChallansNum <= 0 && delAmountNum <= 0) {
        errs.deliveredChallans = t('greyDelivery.validation.partialRequired');
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      toast.error(t('common.error'));
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        sodaDate,
        billPartyId,
        billPartyGST: billPartyGST.trim().toUpperCase(),
        deliveryToPartyId,
        deliveryToGST: deliveryToGST.trim().toUpperCase(),
        deliveryAddressType,
        deliveryAddress:
          deliveryAddressType === 'SAME_AS_BILL_PARTY'
            ? billPartyAddress
            : deliveryAddress.trim(),
        rate: parseFloat(rate),
        gstPercentage: parseFloat(gstPercentage),
        challanAmount: parseFloat(challanAmount),
        numberOfChallans: parseInt(numberOfChallans, 10),
        paymentTerms,
        deliveryStatus,
        deliveredChallans:
          deliveryStatus === 'DELIVERED'
            ? parseInt(numberOfChallans, 10)
            : deliveryStatus === 'PARTIAL'
              ? parseInt(deliveredChallans || '0', 10)
              : 0,
        deliveredAmount:
          deliveryStatus === 'DELIVERED'
            ? totalChallanAmount
            : deliveryStatus === 'PARTIAL'
              ? parseFloat(deliveredAmount || '0')
              : 0,
        brokerName: brokerName.trim(),
        originalSodaMessage,
      };

      const saved = editingSoda
        ? await GreyDeliveryService.updateSoda(editingSoda._id, payload)
        : await GreyDeliveryService.createSoda(payload);

      toast.success(editingSoda ? t('greyDelivery.updatedSuccess') : t('greyDelivery.savedSuccess'));
      setIsDirty(false);
      onSaved(saved);
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const inputClass = (hasError?: boolean) =>
    `w-full px-3 py-2 text-xs rounded-lg border transition-colors focus:outline-none ${
      hasError
        ? 'border-rose-500 bg-rose-50/20'
        : isLight
          ? 'border-[#D8CEC3] bg-[#FAF8F5] focus:border-[#49372B] focus:bg-white text-[#30251F]'
          : 'border-slate-700 bg-slate-900 focus:border-[#B08D62] focus:bg-slate-950 text-slate-100'
    }`;

  const sectionClass = `rounded-xl border p-4 space-y-3.5 ${
    isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/70 border-slate-800'
  }`;

  const sectionTitleClass = `text-xs font-bold uppercase tracking-wider flex items-center gap-2 ${
    isLight ? 'text-[#49372B]' : 'text-[#B08D62]'
  }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs overflow-y-auto">
      <div
        className={`w-full max-w-3xl my-6 rounded-2xl border shadow-2xl flex flex-col max-h-[92vh] overflow-hidden ${
          isLight ? 'bg-[#F7F5F0] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-6 py-4 border-b shrink-0 ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
          }`}
        >
          <div>
            <h3 className={`text-base font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
              {editingSoda
                ? `${t('greyDelivery.editSoda')} (${editingSoda.sodaNumber})`
                : t('greyDelivery.newSoda')}
            </h3>
            <p className={`text-xs mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              {t('greyDelivery.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={handleAttemptClose}
            className={`p-1.5 rounded-lg transition-colors ${
              isLight
                ? 'text-[#6B5B52] hover:bg-[#F2EFEB] hover:text-[#30251F]'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* 1. Basic Details */}
          <div className={sectionClass}>
            <h4 className={sectionTitleClass}>
              <Calendar size={14} />
              <span>{t('greyDelivery.sectionBasic')}</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                  {t('greyDelivery.sodaDate')} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={sodaDate}
                  onChange={(e) => {
                    setSodaDate(e.target.value);
                    setIsDirty(true);
                    if (errors.sodaDate) setErrors((p) => ({ ...p, sodaDate: '' }));
                  }}
                  className={inputClass(Boolean(errors.sodaDate))}
                  disabled={submitting}
                />
                {errors.sodaDate && (
                  <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                    <AlertCircle size={11} /> {errors.sodaDate}
                  </p>
                )}
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                  {t('greyDelivery.deliveryStatus')}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDeliveryStatus('PENDING');
                      setDeliveredChallans('0');
                      setDeliveredAmount('0');
                      setIsDirty(true);
                    }}
                    className={`py-2 px-2 rounded-lg border text-xs font-semibold transition-colors ${
                      deliveryStatus === 'PENDING'
                        ? isLight
                          ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#B45309]'
                          : 'bg-amber-500/20 border-amber-500 text-amber-300'
                        : isLight
                          ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#6B5B52]'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {t('greyDelivery.statusNotDelivered')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeliveryStatus('PARTIAL');
                      setIsDirty(true);
                    }}
                    className={`py-2 px-2 rounded-lg border text-xs font-semibold transition-colors ${
                      deliveryStatus === 'PARTIAL'
                        ? isLight
                          ? 'bg-sky-50 border-sky-500 text-sky-800'
                          : 'bg-sky-500/20 border-sky-500 text-sky-300'
                        : isLight
                          ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#6B5B52]'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {t('greyDelivery.statusPartial')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeliveryStatus('DELIVERED');
                      setDeliveredChallans(numberOfChallans || '0');
                      setDeliveredAmount(String(totalChallanAmount));
                      setIsDirty(true);
                    }}
                    className={`py-2 px-2 rounded-lg border text-xs font-semibold transition-colors ${
                      deliveryStatus === 'DELIVERED'
                        ? isLight
                          ? 'bg-[#ECFDF5] border-[#10B981] text-[#047857]'
                          : 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                        : isLight
                          ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#6B5B52]'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {t('greyDelivery.statusDelivered')}
                  </button>
                </div>

                {deliveryStatus === 'PARTIAL' && (
                  <div
                    className={`mt-3 p-3 rounded-lg border space-y-2.5 ${
                      isLight
                        ? 'bg-sky-50/70 border-sky-200'
                        : 'bg-sky-950/30 border-sky-500/30'
                    }`}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={`block text-[11px] font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                          {t('greyDelivery.deliveredChallans')}
                        </label>
                        <input
                          type="number"
                          step="1"
                          min="0"
                          max={numberOfChallans || undefined}
                          placeholder="8"
                          value={deliveredChallans}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDeliveredChallans(val);
                            const count = parseInt(val || '0', 10);
                            const perChallan = parseFloat(challanAmount || '0');
                            if (!Number.isNaN(count) && !Number.isNaN(perChallan) && count >= 0 && perChallan >= 0) {
                              setDeliveredAmount(String(Math.round(count * perChallan * 100) / 100));
                            }
                            setIsDirty(true);
                            if (errors.deliveredChallans) setErrors((p) => ({ ...p, deliveredChallans: '' }));
                          }}
                          className={`${inputClass(Boolean(errors.deliveredChallans))} font-mono`}
                          disabled={submitting}
                        />
                        {errors.deliveredChallans && (
                          <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                            <AlertCircle size={11} /> {errors.deliveredChallans}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className={`block text-[11px] font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                          {t('greyDelivery.deliveredAmount')}
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max={totalChallanAmount || undefined}
                          placeholder="20000"
                          value={deliveredAmount}
                          onChange={(e) => {
                            setDeliveredAmount(e.target.value);
                            setIsDirty(true);
                            if (errors.deliveredAmount) setErrors((p) => ({ ...p, deliveredAmount: '' }));
                          }}
                          className={`${inputClass(Boolean(errors.deliveredAmount))} font-mono`}
                          disabled={submitting}
                        />
                        {errors.deliveredAmount && (
                          <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                            <AlertCircle size={11} /> {errors.deliveredAmount}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className={`text-[11px] font-mono flex flex-wrap items-center justify-between gap-2 pt-1 border-t ${isLight ? 'border-sky-200/80 text-sky-900' : 'border-sky-500/20 text-sky-300'}`}>
                      <span>
                        {t('greyDelivery.remaining')}:{' '}
                        <strong>
                          {Math.max(0, (parseInt(numberOfChallans || '0', 10) || 0) - (parseInt(deliveredChallans || '0', 10) || 0))}
                        </strong>{' '}
                        {t('greyDelivery.numberOfChallans')}
                      </span>
                      <span>
                        <strong>
                          {Math.max(0, Math.round((totalChallanAmount - (parseFloat(deliveredAmount || '0') || 0)) * 100) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                        </strong>{' '}
                        Mtrs
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {editingSoda && (
                <div>
                  <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                    {t('greyDelivery.sodaNumber')}
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={editingSoda.sodaNumber}
                    className={`${inputClass()} font-mono font-bold opacity-80 cursor-not-allowed`}
                  />
                </div>
              )}
            </div>
          </div>

          {/* 2. Party & Delivery Details */}
          <div className={sectionClass}>
            <h4 className={sectionTitleClass}>
              <MapPin size={14} />
              <span>{t('greyDelivery.sectionPartyDelivery')}</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Bill Party */}
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                  {t('greyDelivery.billParty')} <span className="text-rose-500">*</span>
                </label>
                <SearchablePartySelect
                  parties={parties}
                  value={billPartyId}
                  onChange={handleBillPartySelect}
                  onCreateParty={(initialName) => {
                    setQuickCreateTarget('BILL');
                    setQuickCreateInitialName(initialName);
                  }}
                  error={errors.billPartyId}
                  disabled={submitting}
                />
                <p className={`text-[10px] mt-1 ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                  {t('greyDelivery.billPartyHint')}
                </p>
                {errors.billPartyId && (
                  <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                    <AlertCircle size={11} /> {errors.billPartyId}
                  </p>
                )}
              </div>

              {/* Bill Party GST */}
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                  {t('greyDelivery.billPartyGst')}
                </label>
                <input
                  type="text"
                  value={billPartyGST}
                  onChange={(e) => {
                    setBillPartyGST(e.target.value.toUpperCase());
                    setIsDirty(true);
                  }}
                  placeholder="24AAAAA0000A1Z5"
                  className={`${inputClass()} font-mono uppercase`}
                  disabled={submitting}
                />
              </div>

              {/* Delivery To */}
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                  {t('greyDelivery.deliveryTo')} <span className="text-rose-500">*</span>
                </label>
                <SearchablePartySelect
                  parties={parties}
                  value={deliveryToPartyId}
                  onChange={handleDeliveryToSelect}
                  onCreateParty={(initialName) => {
                    setQuickCreateTarget('DELIVERY');
                    setQuickCreateInitialName(initialName);
                  }}
                  error={errors.deliveryToPartyId}
                  disabled={submitting}
                />
                {errors.deliveryToPartyId && (
                  <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                    <AlertCircle size={11} /> {errors.deliveryToPartyId}
                  </p>
                )}
              </div>

              {/* Delivery To GST */}
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                  {t('greyDelivery.deliveryToGst')}
                </label>
                <input
                  type="text"
                  value={deliveryToGST}
                  onChange={(e) => {
                    setDeliveryToGST(e.target.value.toUpperCase());
                    setIsDirty(true);
                  }}
                  placeholder="24AAAAA0000A1Z5"
                  className={`${inputClass()} font-mono uppercase`}
                  disabled={submitting}
                />
              </div>
            </div>

            {/* Delivery Address Option */}
            <div className={`pt-2 border-t ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
              <label className={`block text-xs font-semibold mb-2 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                {t('greyDelivery.deliveryAddress')}
              </label>

              <div className="flex flex-wrap gap-3 mb-2.5">
                <label
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                    deliveryAddressType === 'SAME_AS_BILL_PARTY'
                      ? isLight
                        ? 'keep-white bg-[#49372B] text-white border-[#49372B]'
                        : 'bg-[#B08D62]/20 text-[#B08D62] border-[#B08D62]'
                      : isLight
                        ? 'bg-[#FAF8F5] text-[#6B5B52] border-[#D8CEC3]'
                        : 'bg-slate-900 text-slate-400 border-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="deliveryAddressType"
                    checked={deliveryAddressType === 'SAME_AS_BILL_PARTY'}
                    onChange={() => {
                      setDeliveryAddressType('SAME_AS_BILL_PARTY');
                      setDeliveryAddress(billPartyAddress);
                      setIsDirty(true);
                      if (errors.deliveryAddress) setErrors((p) => ({ ...p, deliveryAddress: '' }));
                    }}
                    className="sr-only"
                  />
                  <span>{t('greyDelivery.sameAsBillParty')}</span>
                </label>

                <label
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                    deliveryAddressType === 'DIFFERENT'
                      ? isLight
                        ? 'keep-white bg-[#49372B] text-white border-[#49372B]'
                        : 'bg-[#B08D62]/20 text-[#B08D62] border-[#B08D62]'
                      : isLight
                        ? 'bg-[#FAF8F5] text-[#6B5B52] border-[#D8CEC3]'
                        : 'bg-slate-900 text-slate-400 border-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="deliveryAddressType"
                    checked={deliveryAddressType === 'DIFFERENT'}
                    onChange={() => {
                      setDeliveryAddressType('DIFFERENT');
                      setDeliveryAddress('');
                      setIsDirty(true);
                    }}
                    className="sr-only"
                  />
                  <span>{t('greyDelivery.differentDeliveryAddress')}</span>
                </label>
              </div>

              {deliveryAddressType === 'SAME_AS_BILL_PARTY' ? (
                <div
                  className={`px-3 py-2 rounded-lg border text-xs ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F]'
                      : 'bg-slate-950/60 border-slate-800 text-slate-300'
                  }`}
                >
                  {billPartyAddress || '—'}
                </div>
              ) : (
                <div>
                  <textarea
                    rows={2}
                    value={deliveryAddress}
                    onChange={(e) => {
                      setDeliveryAddress(e.target.value);
                      setIsDirty(true);
                      if (errors.deliveryAddress) setErrors((p) => ({ ...p, deliveryAddress: '' }));
                    }}
                    placeholder={t('greyDelivery.enterDeliveryAddress')}
                    className={`${inputClass(Boolean(errors.deliveryAddress))} resize-none`}
                    disabled={submitting}
                  />
                  {errors.deliveryAddress && (
                    <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                      <AlertCircle size={11} /> {errors.deliveryAddress}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 3. Commercial Details */}
          <div className={sectionClass}>
            <h4 className={sectionTitleClass}>
              <IndianRupee size={14} />
              <span>{t('greyDelivery.sectionCommercial')}</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Rate */}
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                  {t('greyDelivery.rate')} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="21"
                  value={rate}
                  onChange={(e) => {
                    setRate(e.target.value);
                    setIsDirty(true);
                    if (errors.rate) setErrors((p) => ({ ...p, rate: '' }));
                  }}
                  className={`${inputClass(Boolean(errors.rate))} font-mono`}
                  disabled={submitting}
                />
                {errors.rate && (
                  <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                    <AlertCircle size={11} /> {errors.rate}
                  </p>
                )}
              </div>

              {/* Configurable GST % */}
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                  {t('greyDelivery.gstPercentage')} <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={gstPercentage}
                    onChange={(e) => {
                      setGstPercentage(e.target.value);
                      setIsDirty(true);
                      if (errors.gstPercentage) setErrors((p) => ({ ...p, gstPercentage: '' }));
                    }}
                    className={`${inputClass(Boolean(errors.gstPercentage))} font-mono`}
                    disabled={submitting}
                  />
                </div>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {GST_PRESETS.map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => {
                        setGstPercentage(String(pct));
                        setIsDirty(true);
                      }}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                        Number(gstPercentage) === pct
                          ? isLight
                            ? 'bg-[#49372B] text-white border-[#49372B]'
                            : 'bg-[#B08D62] text-slate-950 border-[#B08D62] font-bold'
                          : isLight
                            ? 'bg-[#FAF8F5] text-[#6B5B52] border-[#D8CEC3] hover:bg-[#F2EFEB]'
                            : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
                {errors.gstPercentage && (
                  <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                    <AlertCircle size={11} /> {errors.gstPercentage}
                  </p>
                )}
              </div>

              {/* Payment Terms */}
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                  {t('greyDelivery.paymentTerms')} <span className="text-rose-500">*</span>
                </label>
                <select
                  value={paymentTerms}
                  onChange={(e) => {
                    setPaymentTerms(e.target.value as SodaPaymentTerms);
                    setIsDirty(true);
                  }}
                  className={inputClass()}
                  disabled={submitting}
                >
                  <option value="NET">{t('greyDelivery.net')}</option>
                  <option value="2_PERCENT_LESS">{t('greyDelivery.twoPercentLess')}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              {/* Challan Amount */}
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                  {t('greyDelivery.challanAmount')} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="2500"
                  value={challanAmount}
                  onChange={(e) => {
                    setChallanAmount(e.target.value);
                    setIsDirty(true);
                    if (errors.challanAmount) setErrors((p) => ({ ...p, challanAmount: '' }));
                  }}
                  className={`${inputClass(Boolean(errors.challanAmount))} font-mono`}
                  disabled={submitting}
                />
                {errors.challanAmount && (
                  <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                    <AlertCircle size={11} /> {errors.challanAmount}
                  </p>
                )}
              </div>

              {/* Number of Challans */}
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                  {t('greyDelivery.numberOfChallans')} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  placeholder="10"
                  value={numberOfChallans}
                  onChange={(e) => {
                    setNumberOfChallans(e.target.value);
                    setIsDirty(true);
                    if (errors.numberOfChallans) setErrors((p) => ({ ...p, numberOfChallans: '' }));
                  }}
                  className={`${inputClass(Boolean(errors.numberOfChallans))} font-mono`}
                  disabled={submitting}
                />
                {errors.numberOfChallans && (
                  <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                    <AlertCircle size={11} /> {errors.numberOfChallans}
                  </p>
                )}
              </div>

              {/* Total Challan Amount (Read-Only Calculated) */}
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                  {t('greyDelivery.totalChallanAmount')}
                </label>
                <div
                  className={`flex items-center justify-between px-3 py-2 rounded-lg border font-mono text-xs font-bold ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#B08D62]/50 text-[#49372B]'
                      : 'bg-slate-950 border-[#B08D62]/40 text-[#B08D62]'
                  }`}
                >
                  <Calculator size={13} className="opacity-70" />
                  <span>{totalChallanAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })} Mtrs</span>
                </div>
                <p className={`text-[10px] mt-1 ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                  {t('greyDelivery.calculatedFormula')}
                </p>
              </div>
            </div>
          </div>

          {/* 4. Broker Information */}
          <div className={sectionClass}>
            <h4 className={sectionTitleClass}>
              <UserCheck size={14} />
              <span>{t('greyDelivery.sectionBroker')}</span>
            </h4>

            <div>
              <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                {t('greyDelivery.brokerName')}
              </label>
              <SearchableBrokerSelect
                brokers={brokers}
                value={brokerName}
                onChange={(val) => {
                  setBrokerName(val);
                  setIsDirty(true);
                }}
                onAddNewBroker={(newName) => {
                  onBrokerAdded?.(newName);
                }}
                placeholder={t('greyDelivery.brokerPlaceholder')}
                disabled={submitting}
              />
            </div>
          </div>

          {/* 5. Original WhatsApp Message */}
          <div className={sectionClass}>
            <div className="flex items-center justify-between">
              <h4 className={sectionTitleClass}>
                <MessageSquareText size={14} />
                <span>{t('greyDelivery.sectionWhatsapp')}</span>
              </h4>
              <span className={`text-[10px] ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                {t('greyDelivery.originalMessageHint')}
              </span>
            </div>

            <textarea
              rows={5}
              value={originalSodaMessage}
              onChange={(e) => {
                setOriginalSodaMessage(e.target.value);
                setIsDirty(true);
              }}
              placeholder={t('greyDelivery.originalMessagePlaceholder')}
              className={`${inputClass()} font-mono leading-relaxed`}
              disabled={submitting}
            />
          </div>

          {/* Footer Buttons */}
          <div
            className={`flex items-center justify-end gap-3 pt-3 border-t ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}
          >
            <button
              type="button"
              onClick={handleAttemptClose}
              disabled={submitting}
              className={`px-4 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                isLight
                  ? 'border-[#D8CEC3] bg-white text-[#6B5B52] hover:bg-[#F2EFEB]'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {t('common.cancel')}
            </button>

            <button
              type="submit"
              disabled={submitting}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-semibold shadow-sm transition-colors disabled:opacity-60 ${
                isLight
                  ? 'bg-[#49372B] hover:bg-[#3a2b22] text-white'
                  : 'bg-[#B08D62] hover:bg-[#9c7a52] text-slate-950 font-bold'
              }`}
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{editingSoda ? t('greyDelivery.updateSoda') : t('greyDelivery.saveSoda')}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Unsaved Changes Confirmation Dialog */}
      {confirmCloseOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70">
          <div
            className={`w-full max-w-sm rounded-xl border p-5 shadow-2xl space-y-4 ${
              isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
            }`}
          >
            <h4 className={`text-sm font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
              {t('common.confirm')}
            </h4>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>
              {t('greyDelivery.unsavedWarning')}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmCloseOpen(false)}
                className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#FAF8F5]'
                    : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmCloseOpen(false);
                  onClose();
                }}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
              >
                {t('common.close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Create Party Modal */}
      <QuickCreatePartyModal
        isOpen={Boolean(quickCreateTarget)}
        initialName={quickCreateInitialName}
        onClose={() => setQuickCreateTarget(null)}
        onCreated={(newParty) => {
          onPartyCreated?.(newParty);
          if (quickCreateTarget === 'BILL') {
            handleBillPartySelect(newParty);
          } else if (quickCreateTarget === 'DELIVERY') {
            handleDeliveryToSelect(newParty);
          }
          setQuickCreateTarget(null);
        }}
      />
    </div>
  );
};

