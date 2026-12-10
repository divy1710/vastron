import React, { useState, useEffect } from 'react';
import {
  Users,
  Plus,
  Search,
  Edit2,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { SalesPurchaseService } from '../services/sales-purchase.service';
import { TradePartyModal } from '../components/TradePartyModal';
import type { TradeParty } from '../types/sales-purchase.types';

export const TradePartyMasterPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [parties, setParties] = useState<TradeParty[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [partyTypeFilter, setPartyTypeFilter] = useState<string>('');

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingParty, setEditingParty] = useState<TradeParty | null>(null);

  const fetchParties = async () => {
    setLoading(true);
    try {
      const res = await SalesPurchaseService.getParties({
        search,
        partyType: partyTypeFilter || undefined,
      });
      setParties(res);
    } catch {
      toast.error('Failed to load parties.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParties();
  }, [partyTypeFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchParties();
  };

  const handleEdit = (p: TradeParty) => {
    setEditingParty(p);
    setIsModalOpen(true);
  };

  const handleAddNew = () => {
    setEditingParty(null);
    setIsModalOpen(true);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className={`text-2xl font-bold tracking-tight ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
            Trade Party Master
          </h1>
          <p className={`text-xs mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Configure supplier and customer profiles with party-specific default credit terms (e.g. 19d yarn, 45d fabric)
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddNew}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98] ${
            isLight
              ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
              : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
          }`}
        >
          <Plus size={16} />
          <span>Add New Party</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div
        className={`p-4 rounded-xl border flex flex-col sm:flex-row items-center gap-3 text-xs ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
        }`}
      >
        <form onSubmit={handleSearchSubmit} className="flex-1 w-full flex items-center gap-2">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search party name, GSTIN, phone, contact person..."
              className={`w-full pl-9 pr-3 py-2 rounded-lg border focus:outline-none ${
                isLight ? 'border-[#D8CEC3] bg-[#FAF8F5]' : 'border-slate-700 bg-slate-950'
              }`}
            />
          </div>
          <button
            type="submit"
            className={`px-3 py-2 rounded-lg font-semibold text-xs border ${
              isLight ? 'border-[#D8CEC3] bg-[#F2EFEB]' : 'border-slate-700 bg-slate-800'
            }`}
          >
            Search
          </button>
        </form>

        <select
          value={partyTypeFilter}
          onChange={(e) => setPartyTypeFilter(e.target.value)}
          className={`p-2 rounded-lg border font-medium focus:outline-none ${
            isLight ? 'border-[#D8CEC3] bg-white' : 'border-slate-700 bg-slate-950'
          }`}
        >
          <option value="">All Party Types</option>
          <option value="SUPPLIER">Suppliers Only</option>
          <option value="CUSTOMER">Customers Only</option>
          <option value="BOTH">Both (Dual Trade)</option>
        </select>
      </div>

      {/* Parties Table */}
      <div
        className={`rounded-2xl border shadow-xs overflow-hidden ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
        }`}
      >
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <Loader2 className={`animate-spin ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} size={28} />
          </div>
        ) : parties.length === 0 ? (
          <div className="py-16 text-center">
            <Users size={36} className="mx-auto text-slate-400 mb-2" />
            <p className="text-sm font-semibold">No trade parties found</p>
            <p className="text-xs text-slate-400 mt-1">
              Click "Add New Party" to create your first party master entry.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead
                className={`uppercase text-[11px] font-semibold border-b ${
                  isLight ? 'bg-[#FAF8F5] text-[#49372B] border-[#E6E0D8]' : 'bg-slate-950 text-slate-300 border-slate-800'
                }`}
              >
                <tr>
                  <th className="p-3">Party Name</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">GSTIN</th>
                  <th className="p-3">Contact</th>
                  <th className="p-3">Address</th>
                  <th className="p-3 text-center">Purchase Due Days</th>
                  <th className="p-3 text-center">Sales Due Days</th>
                  <th className="p-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-inherit">
                {parties.map((p) => (
                  <tr
                    key={p._id}
                    className={`transition-colors ${
                      isLight ? 'hover:bg-[#FAF8F5]' : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="p-3 font-semibold text-slate-900 dark:text-slate-100">{p.name}</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          p.partyType === 'SUPPLIER'
                            ? 'bg-blue-500/10 text-blue-600'
                            : p.partyType === 'CUSTOMER'
                              ? 'bg-purple-500/10 text-purple-600'
                              : 'bg-emerald-500/10 text-emerald-600'
                        }`}
                      >
                        {p.partyType}
                      </span>
                    </td>
                    <td className="p-3 font-mono text-slate-500">{p.gstin || '—'}</td>
                    <td className="p-3 text-slate-600 dark:text-slate-300">
                      {p.contactPerson ? `${p.contactPerson} (${p.phone || ''})` : p.phone || '—'}
                    </td>
                    <td className="p-3 text-slate-500 max-w-[180px] truncate">{p.address || p.city || '—'}</td>
                    <td className="p-3 text-center font-mono font-bold text-[#49372B] dark:text-emerald-400">
                      {p.defaultPurchaseDueDays} Days
                    </td>
                    <td className="p-3 text-center font-mono font-bold text-[#49372B] dark:text-emerald-400">
                      {p.defaultSalesDueDays} Days
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEdit(p)}
                          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                          title="Edit Party Details"
                        >
                          <Edit2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <TradePartyModal
        isOpen={isModalOpen}
        party={editingParty}
        onClose={() => setIsModalOpen(false)}
        onSaved={fetchParties}
      />
    </div>
  );
};

