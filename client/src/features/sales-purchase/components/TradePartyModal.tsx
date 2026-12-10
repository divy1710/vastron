import React, { useState, useEffect } from 'react';
import { X, Users, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { SalesPurchaseService } from '../services/sales-purchase.service';
import type { TradeParty, PartyTradeType } from '../types/sales-purchase.types';

interface TradePartyModalProps {
  isOpen: boolean;
  party?: TradeParty | null;
  initialValues?: Partial<TradeParty>;
  defaultType?: PartyTradeType;
  onClose: () => void;
  onSaved?: () => void;
  onPartyCreated?: (createdParty: TradeParty) => void;
  onSuccess?: (createdParty: TradeParty) => void;
}

export const TradePartyModal: React.FC<TradePartyModalProps> = ({
  isOpen,
  party,
  initialValues,
  defaultType,
  onClose,
  onSaved,
  onPartyCreated,
  onSuccess,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [name, setName] = useState('');
  const [partyType, setPartyType] = useState<PartyTradeType>('BOTH');
  const [gstin, setGstin] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('Gujarat');
  const [placeOfSupply, setPlaceOfSupply] = useState('24-Gujarat');
  const [pincode, setPincode] = useState('');
  const [defaultPurchaseDueDays, setDefaultPurchaseDueDays] = useState<number>(19);
  const [defaultSalesDueDays, setDefaultSalesDueDays] = useState<number>(45);
  const [interestRate, setInterestRate] = useState<number>(0);
  const [openingBalance, setOpeningBalance] = useState<number>(0);
  const [openingBalanceType, setOpeningBalanceType] = useState<'DEBIT' | 'CREDIT'>('CREDIT');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (party) {
      setName(party.name || '');
      setPartyType(party.partyType || 'BOTH');
      setGstin(party.gstin || '');
      setPanNumber(party.panNumber || '');
      setContactPerson(party.contactPerson || '');
      setPhone(party.phone || '');
      setEmail(party.email || '');
      setAddress(party.address || '');
      setCity(party.city || '');
      setState(party.state || 'Gujarat');
      setPlaceOfSupply(party.placeOfSupply || '24-Gujarat');
      setPincode(party.pincode || '');
      setDefaultPurchaseDueDays(party.defaultPurchaseDueDays ?? 19);
      setDefaultSalesDueDays(party.defaultSalesDueDays ?? 45);
      setInterestRate(party.interestRate || 0);
      setOpeningBalance(party.openingBalance || 0);
      setOpeningBalanceType(party.openingBalanceType || 'CREDIT');
      setNotes(party.notes || '');
    } else if (initialValues) {
      setName(initialValues.name || '');
      setPartyType(initialValues.partyType || 'BOTH');
      const g = (initialValues.gstin || '').trim().toUpperCase();
      setGstin(g);
      setPanNumber(initialValues.panNumber || (g.length === 15 ? g.slice(2, 12) : ''));
      setContactPerson(initialValues.contactPerson || '');
      setPhone(initialValues.phone || '');
      setEmail(initialValues.email || '');
      setAddress(initialValues.address || '');
      setCity(initialValues.city || '');
      setState(initialValues.state || 'Gujarat');
      setPlaceOfSupply(initialValues.placeOfSupply || '24-Gujarat');
      setPincode(initialValues.pincode || '');
      setDefaultPurchaseDueDays(initialValues.defaultPurchaseDueDays ?? 19);
      setDefaultSalesDueDays(initialValues.defaultSalesDueDays ?? 45);
      setInterestRate(initialValues.interestRate || 0);
      setOpeningBalance(initialValues.openingBalance || 0);
      setOpeningBalanceType(initialValues.openingBalanceType || 'CREDIT');
      setNotes(initialValues.notes || '');
    } else {
      setName('');
      setPartyType(defaultType || 'BOTH');
      setGstin('');
      setPanNumber('');
      setContactPerson('');
      setPhone('');
      setEmail('');
      setAddress('');
      setCity('');
      setState('Gujarat');
      setPlaceOfSupply('24-Gujarat');
      setPincode('');
      setDefaultPurchaseDueDays(19);
      setDefaultSalesDueDays(45);
      setInterestRate(0);
      setOpeningBalance(0);
      setOpeningBalanceType('CREDIT');
      setNotes('');
    }
  }, [party, initialValues, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Party name is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: Partial<TradeParty> = {
        name: name.trim(),
        partyType,
        gstin: gstin.trim().toUpperCase(),
        panNumber: panNumber.trim().toUpperCase(),
        contactPerson: contactPerson.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        city: city.trim(),
        state: state.trim(),
        placeOfSupply: placeOfSupply.trim(),
        pincode: pincode.trim(),
        defaultPurchaseDueDays: Number(defaultPurchaseDueDays),
        defaultSalesDueDays: Number(defaultSalesDueDays),
        interestRate: Number(interestRate),
        openingBalance: Number(openingBalance),
        openingBalanceType,
        notes: notes.trim(),
      };

      if (party) {
        await SalesPurchaseService.updateParty(party._id, payload);
        toast.success('Party master updated successfully!');
      } else {
        const created = await SalesPurchaseService.createParty(payload);
        toast.success('New trade party registered successfully!');
        if (onPartyCreated) {
          onPartyCreated(created);
        }
        if (onSuccess) {
          onSuccess(created);
        }
      }

      if (onSaved) onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save party details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-fade-in">
      <div
        className={`w-full max-w-2xl rounded-2xl border p-6 shadow-2xl transition-all my-auto max-h-[92vh] flex flex-col ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
        }`}
      >
        <div className="flex items-center justify-between pb-4 border-b border-inherit shrink-0">
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-lg ${
                isLight ? 'bg-[#49372B] text-white' : 'bg-emerald-400 text-slate-950'
              }`}
            >
              <Users size={20} />
            </div>
            <div>
              <h3 className={`text-base font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
                {party ? 'Edit Party Master' : 'Add New Trade Party'}
              </h3>
              <p className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                Manage supplier/customer profiles & default credit terms
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-md transition-colors ${
              isLight ? 'text-slate-400 hover:text-slate-600' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 py-4 overflow-y-auto text-xs flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Company / Party Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. ABC Yarn Industries"
                className={`w-full p-2 rounded-lg border font-semibold focus:outline-none ${
                  isLight ? 'border-[#D8CEC3] bg-white text-[#30251F]' : 'border-slate-700 bg-slate-950 text-slate-100'
                }`}
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Party Classification</label>
              <select
                value={partyType}
                onChange={(e) => setPartyType(e.target.value as PartyTradeType)}
                className={`w-full p-2 rounded-lg border font-semibold focus:outline-none ${
                  isLight ? 'border-[#D8CEC3] bg-white text-[#30251F]' : 'border-slate-700 bg-slate-950 text-slate-100'
                }`}
              >
                <option value="BOTH">Supplier & Customer (Both)</option>
                <option value="SUPPLIER">Supplier (Purchase)</option>
                <option value="CUSTOMER">Customer (Sales)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">GSTIN Number</label>
              <input
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="24AAAAA0000A1Z5"
                className={`w-full p-2 rounded-lg border uppercase font-mono focus:outline-none ${
                  isLight ? 'border-[#D8CEC3] bg-white text-[#30251F]' : 'border-slate-700 bg-slate-950 text-slate-100'
                }`}
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">PAN Number</label>
              <input
                type="text"
                value={panNumber}
                onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                placeholder="AAAAA0000A"
                className={`w-full p-2 rounded-lg border uppercase font-mono focus:outline-none ${
                  isLight ? 'border-[#D8CEC3] bg-white text-[#30251F]' : 'border-slate-700 bg-slate-950 text-slate-100'
                }`}
              />
            </div>
          </div>

          {/* Configurable Payment Terms (Primary Requirement) */}
          <div
            className={`p-3.5 rounded-xl border ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
            }`}
          >
            <h4 className="font-bold text-[#49372B] dark:text-slate-300 uppercase tracking-wider mb-2">
              Default Credit Terms (User Configurable)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">
                  Default Purchase Due Days (e.g. 19 for Yarn)
                </label>
                <input
                  type="number"
                  min="0"
                  value={defaultPurchaseDueDays}
                  onChange={(e) => setDefaultPurchaseDueDays(Number(e.target.value))}
                  className={`w-full p-2 rounded-lg border font-mono font-bold focus:outline-none ${
                    isLight ? 'border-[#49372B] bg-white text-[#49372B]' : 'border-emerald-400 bg-slate-900 text-emerald-300'
                  }`}
                />
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Applied to new purchase bills for this vendor.
                </p>
              </div>

              <div>
                <label className="block font-semibold mb-1">
                  Default Sales Due Days (e.g. 45 for Fabric)
                </label>
                <input
                  type="number"
                  min="0"
                  value={defaultSalesDueDays}
                  onChange={(e) => setDefaultSalesDueDays(Number(e.target.value))}
                  className={`w-full p-2 rounded-lg border font-mono font-bold focus:outline-none ${
                    isLight ? 'border-[#49372B] bg-white text-[#49372B]' : 'border-emerald-400 bg-slate-900 text-emerald-300'
                  }`}
                />
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Applied to new sales invoices for this client.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1">Contact Person</label>
              <input
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="Full name"
                className={`w-full p-2 rounded-lg border focus:outline-none ${
                  isLight ? 'border-[#D8CEC3] bg-white text-[#30251F]' : 'border-slate-700 bg-slate-950 text-slate-100'
                }`}
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Phone / Mobile</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className={`w-full p-2 rounded-lg border focus:outline-none ${
                  isLight ? 'border-[#D8CEC3] bg-white text-[#30251F]' : 'border-slate-700 bg-slate-950 text-slate-100'
                }`}
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Official Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="billing@party.com"
                className={`w-full p-2 rounded-lg border focus:outline-none ${
                  isLight ? 'border-[#D8CEC3] bg-white text-[#30251F]' : 'border-slate-700 bg-slate-950 text-slate-100'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Billing Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Plot / Mill address, GIDC, Textile Market"
                className={`w-full p-2 rounded-lg border focus:outline-none ${
                  isLight ? 'border-[#D8CEC3] bg-white text-[#30251F]' : 'border-slate-700 bg-slate-950 text-slate-100'
                }`}
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Place of Supply</label>
              <input
                type="text"
                value={placeOfSupply}
                onChange={(e) => setPlaceOfSupply(e.target.value)}
                placeholder="e.g. 24-Gujarat"
                className={`w-full p-2 rounded-lg border focus:outline-none ${
                  isLight ? 'border-[#D8CEC3] bg-white text-[#30251F]' : 'border-slate-700 bg-slate-950 text-slate-100'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Opening Balance (₹)</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(Number(e.target.value))}
                  className={`w-full p-2 rounded-lg border font-mono focus:outline-none ${
                    isLight ? 'border-[#D8CEC3] bg-white text-[#30251F]' : 'border-slate-700 bg-slate-950 text-slate-100'
                  }`}
                />
                <select
                  value={openingBalanceType}
                  onChange={(e) => setOpeningBalanceType(e.target.value as any)}
                  className={`p-2 rounded-lg border font-semibold focus:outline-none ${
                    isLight ? 'border-[#D8CEC3] bg-white text-[#30251F]' : 'border-slate-700 bg-slate-950 text-slate-100'
                  }`}
                >
                  <option value="CREDIT">Cr (Payable)</option>
                  <option value="DEBIT">Dr (Receivable)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Default Overdue Interest Rate (% p.a.)</label>
              <input
                type="number"
                min="0"
                value={interestRate}
                onChange={(e) => setInterestRate(Number(e.target.value))}
                placeholder="e.g. 18"
                className={`w-full p-2 rounded-lg border font-mono focus:outline-none ${
                  isLight ? 'border-[#D8CEC3] bg-white text-[#30251F]' : 'border-slate-700 bg-slate-950 text-slate-100'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Internal Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Preferred broker, mill quality preferences..."
              className={`w-full p-2 rounded-lg border focus:outline-none ${
                isLight ? 'border-[#D8CEC3] bg-white text-[#30251F]' : 'border-slate-700 bg-slate-950 text-slate-100'
              }`}
            />
          </div>

          <div className="pt-3 border-t border-inherit flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                isLight
                  ? 'border-[#D8CEC3] text-[#49372B] hover:bg-[#F2EFEB]'
                  : 'border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-lg shadow-sm transition-colors ${
                isLight
                  ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                  : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
              }`}
            >
              <CheckCircle2 size={16} />
              <span>{isSubmitting ? 'Saving…' : party ? 'Update Party' : 'Create Party'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

