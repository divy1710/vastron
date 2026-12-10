import React, { useState, useEffect } from 'react';
import { X, Building2, Loader2, Save, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { GreyDeliveryService } from '../services/grey-delivery.service';
import type { GreyPartyOption } from '../types/grey-delivery.types';

interface QuickCreatePartyModalProps {
  isOpen: boolean;
  initialName?: string;
  onClose: () => void;
  onCreated: (party: GreyPartyOption) => void;
}

export const QuickCreatePartyModal: React.FC<QuickCreatePartyModalProps> = ({
  isOpen,
  initialName = '',
  onClose,
  onCreated,
}) => {
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';

  const [name, setName] = useState(initialName);
  const [gstin, setGstin] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('Gujarat');
  const [pincode, setPincode] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName(initialName);
      setGstin('');
      setPhone('');
      setAddress('');
      setCity('');
      setState('Gujarat');
      setPincode('');
      setError('');
    }
  }, [isOpen, initialName]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (name.trim().length < 2) {
      setError(t('greyDelivery.partyNameRequired'));
      return;
    }

    setSaving(true);
    setError('');
    try {
      const created = await GreyDeliveryService.createParty({
        name: name.trim(),
        gstin: gstin.trim().toUpperCase(),
        phone: phone.trim(),
        address: address.trim(),
        city: city.trim(),
        state: state.trim() || 'Gujarat',
        pincode: pincode.trim(),
        partyType: 'CUSTOMER',
      });
      toast.success(t('greyDelivery.partyCreatedSuccess'));
      onCreated(created);
      onClose();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || t('common.error');
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const inputClass = `w-full px-3 py-2 text-xs rounded-lg border focus:outline-none transition-colors ${
    isLight
      ? 'border-[#D8CEC3] bg-[#FAF8F5] focus:border-[#49372B] focus:bg-white text-[#30251F]'
      : 'border-slate-700 bg-slate-900 focus:border-[#B08D62] focus:bg-slate-950 text-slate-100'
  }`;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
      <div
        className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
        }`}
      >
        <div
          className={`flex items-center justify-between px-5 py-3.5 border-b ${
            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
          }`}
        >
          <div className="flex items-center gap-2">
            <Building2 size={16} className={isLight ? 'text-[#49372B]' : 'text-[#B08D62]'} />
            <h4 className={`text-sm font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
              {t('greyDelivery.createNewParty')}
            </h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1 rounded-lg ${
              isLight ? 'text-[#6B5B52] hover:bg-[#F2EFEB]' : 'text-slate-400 hover:bg-slate-800'
            }`}
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
              <AlertCircle size={14} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
              {t('greyDelivery.partyName')} <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
              disabled={saving}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                GSTIN
              </label>
              <input
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="24AAAAA0000A1Z5"
                className={`${inputClass} font-mono uppercase`}
                disabled={saving}
              />
            </div>
            <div>
              <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                {t('greyDelivery.partyPhone')}
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputClass}
                disabled={saving}
              />
            </div>
          </div>

          <div>
            <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
              {t('common.address')}
            </label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className={`${inputClass} resize-none`}
              disabled={saving}
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                {t('greyDelivery.partyCity')}
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className={inputClass}
                disabled={saving}
              />
            </div>
            <div>
              <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                {t('greyDelivery.partyState')}
              </label>
              <input
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className={inputClass}
                disabled={saving}
              />
            </div>
            <div>
              <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                {t('greyDelivery.partyPincode')}
              </label>
              <input
                type="text"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                className={`${inputClass} font-mono`}
                disabled={saving}
              />
            </div>
          </div>

          <div className={`pt-3 border-t flex items-center justify-end gap-2 ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className={`px-3.5 py-2 rounded-lg border text-xs font-semibold ${
                isLight
                  ? 'border-[#D8CEC3] bg-white text-[#6B5B52] hover:bg-[#FAF8F5]'
                  : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold ${
                isLight
                  ? 'bg-[#49372B] hover:bg-[#3a2b22] text-white'
                  : 'bg-[#B08D62] hover:bg-[#9c7a52] text-slate-950 font-bold'
              }`}
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              <span>{t('common.create')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

