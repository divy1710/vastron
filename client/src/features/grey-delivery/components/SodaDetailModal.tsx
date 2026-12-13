import React from 'react';
import {
  X,
  Copy,
  Edit2,
  Building2,
  MapPin,
  IndianRupee,
  UserCheck,
  MessageSquareText,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { formatDateDDMMYY, formatDateTimeDDMMYY } from '@/utils/dateFormat';
import type { GreySoda } from '../types/grey-delivery.types';

interface SodaDetailModalProps {
  soda: GreySoda | null;
  onClose: () => void;
  onEdit?: (soda: GreySoda) => void;
  canEdit?: boolean;
}

export const SodaDetailModal: React.FC<SodaDetailModalProps> = ({
  soda,
  onClose,
  onEdit,
  canEdit = false,
}) => {
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';

  if (!soda) return null;

  const handleCopyMessage = async () => {
    if (!soda.originalSodaMessage) return;
    try {
      await navigator.clipboard.writeText(soda.originalSodaMessage);
      toast.success(t('greyDelivery.copiedMessage'));
    } catch {
      toast.error(t('common.error'));
    }
  };

  const cardClass = `rounded-xl border p-4 space-y-2.5 ${
    isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/70 border-slate-800'
  }`;

  const labelClass = `text-[11px] font-medium ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`;
  const valueClass = `text-xs font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`;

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
          <div className="flex items-center gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className={`text-base font-bold font-mono ${isLight ? 'text-[#49372B]' : 'text-white'}`}>
                  {soda.sodaNumber}
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#B08D62]/40 text-[#92714F]'
                      : 'bg-[#B08D62]/15 border-[#B08D62]/30 text-[#B08D62]'
                  }`}
                >
                  {formatDateDDMMYY(soda.sodaDate)}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    soda.deliveryStatus === 'DELIVERED'
                      ? isLight
                        ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                        : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                      : soda.deliveryStatus === 'PARTIAL'
                        ? isLight
                          ? 'bg-sky-50 border-sky-200 text-sky-800'
                          : 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                        : isLight
                          ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                          : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                  }`}
                >
                  {soda.deliveryStatus === 'DELIVERED'
                    ? t('greyDelivery.statusDelivered')
                    : soda.deliveryStatus === 'PARTIAL'
                      ? t('greyDelivery.statusPartial')
                      : t('greyDelivery.statusNotDelivered')}
                </span>
              </div>
              <p className={`text-xs mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                {t('greyDelivery.viewSoda')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {canEdit && onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(soda);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  isLight
                    ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B] hover:bg-[#F2EFEB]'
                    : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Edit2 size={13} />
                <span>{t('common.edit')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={`p-1.5 rounded-lg transition-colors ${
                isLight
                  ? 'text-[#6B5B52] hover:bg-[#F2EFEB] hover:text-[#30251F]'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Parties & GST */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className={cardClass}>
              <div className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${isLight ? 'text-[#49372B]' : 'text-[#B08D62]'}`}>
                <Building2 size={13} />
                <span>{t('greyDelivery.billParty')}</span>
              </div>
              <div>
                <div className={valueClass}>{soda.billPartyName}</div>
                <div className={`text-xs font-mono mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                  {t('greyDelivery.billPartyGst')}: {soda.billPartyGST || '—'}
                </div>
                {soda.billPartyAddress && (
                  <div className={`text-xs mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                    {soda.billPartyAddress}
                  </div>
                )}
              </div>
            </div>

            <div className={cardClass}>
              <div className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${isLight ? 'text-[#49372B]' : 'text-[#B08D62]'}`}>
                <MapPin size={13} />
                <span>{t('greyDelivery.deliveryTo')}</span>
              </div>
              <div>
                <div className={valueClass}>{soda.deliveryToPartyName}</div>
                <div className={`text-xs font-mono mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                  {t('greyDelivery.deliveryToGst')}: {soda.deliveryToGST || '—'}
                </div>
                <div className={`text-[11px] mt-1.5 font-medium ${isLight ? 'text-[#92714F]' : 'text-[#B08D62]'}`}>
                  {soda.deliveryAddressType === 'SAME_AS_BILL_PARTY'
                    ? t('greyDelivery.sameAsBillParty')
                    : t('greyDelivery.differentDeliveryAddress')}
                </div>
                <div className={`text-xs mt-0.5 ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                  {soda.deliveryAddress || '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Commercial Details */}
          <div className={cardClass}>
            <div className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${isLight ? 'text-[#49372B]' : 'text-[#B08D62]'}`}>
              <IndianRupee size={13} />
              <span>{t('greyDelivery.sectionCommercial')}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-1">
              <div>
                <div className={labelClass}>{t('greyDelivery.rate')}</div>
                <div className={`${valueClass} font-mono`}>
                  ₹{Number(soda.rate).toLocaleString('en-IN')} + {soda.gstPercentage}% GST
                </div>
              </div>
              <div>
                <div className={labelClass}>{t('greyDelivery.challanAmount')}</div>
                <div className={`${valueClass} font-mono`}>
                  {Number(soda.challanAmount).toLocaleString('en-IN')} Mtrs
                </div>
              </div>
              <div>
                <div className={labelClass}>{t('greyDelivery.numberOfChallans')}</div>
                <div className={`${valueClass} font-mono`}>{soda.numberOfChallans}</div>
              </div>
              <div>
                <div className={labelClass}>{t('greyDelivery.totalChallanAmount')}</div>
                <div className={`text-sm font-bold font-mono ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}>
                  {Number(soda.totalChallanAmount).toLocaleString('en-IN')} Mtrs
                </div>
              </div>
              <div>
                <div className={labelClass}>{t('greyDelivery.paymentTerms')}</div>
                <div className={valueClass}>
                  {soda.paymentTerms === '2_PERCENT_LESS'
                    ? t('greyDelivery.twoPercentLess')
                    : t('greyDelivery.net')}
                </div>
              </div>
            </div>

            {soda.deliveryStatus === 'PARTIAL' && (
              <div
                className={`mt-3 pt-3 border-t grid grid-cols-1 sm:grid-cols-3 gap-3 ${
                  isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                }`}
              >
                <div>
                  <div className={labelClass}>{t('greyDelivery.deliveredChallans')}</div>
                  <div className={`text-sm font-bold font-mono ${isLight ? 'text-sky-700' : 'text-sky-400'}`}>
                    {soda.deliveredChallans} / {soda.numberOfChallans}
                  </div>
                </div>
                <div>
                  <div className={labelClass}>{t('greyDelivery.deliveredAmount')}</div>
                  <div className={`text-sm font-bold font-mono ${isLight ? 'text-sky-700' : 'text-sky-400'}`}>
                    {Number(soda.deliveredAmount).toLocaleString('en-IN')} Mtrs
                  </div>
                </div>
                <div>
                  <div className={labelClass}>{t('greyDelivery.remaining')}</div>
                  <div className={`text-sm font-bold font-mono ${isLight ? 'text-amber-700' : 'text-amber-400'}`}>
                    {Math.max(0, soda.numberOfChallans - soda.deliveredChallans)} Challans ·{' '}
                    {Math.max(0, Math.round((Number(soda.totalChallanAmount) - Number(soda.deliveredAmount)) * 100) / 100).toLocaleString('en-IN')} Mtrs
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Broker */}
          <div className={cardClass}>
            <div className="flex items-center justify-between">
              <div className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${isLight ? 'text-[#49372B]' : 'text-[#B08D62]'}`}>
                <UserCheck size={13} />
                <span>{t('greyDelivery.brokerName')}</span>
              </div>
              <span className={valueClass}>{soda.brokerName || '—'}</span>
            </div>
          </div>

          {/* Original WhatsApp Message */}
          <div className={cardClass}>
            <div className="flex items-center justify-between gap-2">
              <div className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${isLight ? 'text-[#49372B]' : 'text-[#B08D62]'}`}>
                <MessageSquareText size={13} />
                <span>{t('greyDelivery.originalMessage')}</span>
              </div>

              {soda.originalSodaMessage && (
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                    isLight
                      ? 'bg-[#49372B] text-white border-[#49372B] hover:bg-[#3a2b22]'
                      : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  <Copy size={12} />
                  <span>{t('greyDelivery.copyMessage')}</span>
                </button>
              )}
            </div>

            <pre
              className={`p-3.5 rounded-lg border text-xs font-mono whitespace-pre-wrap break-words leading-relaxed ${
                isLight
                  ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F]'
                  : 'bg-slate-950 border-slate-800 text-slate-200'
              }`}
            >
              {soda.originalSodaMessage || '—'}
            </pre>
          </div>

          {/* Audit Metadata */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border text-[11px] ${
              isLight
                ? 'bg-white border-[#E6E0D8] text-[#6B5B52]'
                : 'bg-slate-900/50 border-slate-800 text-slate-400'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Clock size={12} />
              <span>
                {t('greyDelivery.createdBy')}: <strong className={isLight ? 'text-[#30251F]' : 'text-slate-200'}>{soda.createdByName || '—'}</strong> ({formatDateTimeDDMMYY(soda.createdAt)})
              </span>
            </div>
            <div>
              {t('greyDelivery.lastUpdated')}: <strong className={isLight ? 'text-[#30251F]' : 'text-slate-200'}>{soda.updatedByName || '—'}</strong> ({formatDateTimeDDMMYY(soda.updatedAt)})
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

