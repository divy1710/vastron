import React, { useState, useEffect, useMemo } from 'react';
import {
  IndianRupee,
  PlusCircle,
  CheckCircle2,
  Clock,
  Search,
  CheckSquare,
  Square,
  Loader2,
  X,
  CreditCard,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { PayrollService } from '../services/payroll.service';
import type { AdvanceRecord, Employee, CreateAdvanceInput } from '../types/payroll.types';
import { ROLE_DISPLAY_NAMES } from '../types/payroll.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';

export const AdvanceLedgerPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [advances, setAdvances] = useState<AdvanceRecord[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<ViewMode>('table');

  // Filters
  const [allocationFilter, setAllocationFilter] = useState<string>('ALL');
  const [employeeFilter, setEmployeeFilter] = useState<string>('');
  const [periodFilter, setPeriodFilter] = useState<string>('');
  const [search, setSearch] = useState<string>('');

  // Selected advances for allocation
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showAllocateModal, setShowAllocateModal] = useState<boolean>(false);
  const [targetPeriod, setTargetPeriod] = useState<string>(new Date().toISOString().slice(0, 7)); // YYYY-MM
  const [allocating, setAllocating] = useState<boolean>(false);

  // Add Standalone Advance Modal
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [newAdvanceData, setNewAdvanceData] = useState<CreateAdvanceInput>({
    employeeId: '',
    advanceDate: new Date().toISOString().slice(0, 10),
    amount: 1000,
    notes: '',
    allocatedSalaryPeriod: '',
  });
  const [adding, setAdding] = useState<boolean>(false);

  // Delete Advance State
  const [advanceToDelete, setAdvanceToDelete] = useState<AdvanceRecord | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const isAllocatedParam =
        allocationFilter === 'ALLOCATED' ? true : allocationFilter === 'UNALLOCATED' ? false : undefined;

      const [advRes, empRes] = await Promise.all([
        PayrollService.getAdvances({
          isAllocated: isAllocatedParam,
          employeeId: employeeFilter || undefined,
          period: periodFilter || undefined,
        }),
        PayrollService.getEmployees({ limit: 200 }),
      ]);
      setAdvances(advRes);
      setEmployees(empRes.items);
      setSelectedIds([]);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load advances');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [allocationFilter, employeeFilter, periodFilter]);

  // Client search
  const filteredAdvances = useMemo(() => {
    if (!search.trim()) return advances;
    const q = search.toLowerCase();
    return advances.filter((adv) => {
      const empName = typeof adv.employeeId === 'object' ? adv.employeeId.name : '';
      const empCode = typeof adv.employeeId === 'object' ? adv.employeeId.employeeId : '';
      const notes = adv.notes || '';
      return (
        empName.toLowerCase().includes(q) ||
        empCode.toLowerCase().includes(q) ||
        notes.toLowerCase().includes(q)
      );
    });
  }, [advances, search]);

  // Summary KPIs
  const summary = useMemo(() => {
    let totalAmt = 0;
    let allocatedAmt = 0;
    let unallocatedAmt = 0;
    let unallocatedCount = 0;

    for (const adv of filteredAdvances) {
      if (adv.status === 'CANCELLED') continue;
      totalAmt += adv.amount;
      if (adv.isAllocated) {
        allocatedAmt += adv.amount;
      } else {
        unallocatedAmt += adv.amount;
        unallocatedCount++;
      }
    }

    return {
      totalCount: filteredAdvances.length,
      totalAmt,
      allocatedAmt,
      unallocatedAmt,
      unallocatedCount,
    };
  }, [filteredAdvances]);

  // Toggle selection
  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  // Select all unallocated
  const handleSelectAllUnallocated = () => {
    const unallocatedIds = filteredAdvances.filter((a) => !a.isAllocated).map((a) => a._id);
    if (selectedIds.length === unallocatedIds.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(unallocatedIds);
    }
  };

  // Allocate selected
  const handleAllocateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      toast.error('No advances selected');
      return;
    }
    if (!targetPeriod || !/^\d{4}-\d{2}$/.test(targetPeriod)) {
      toast.error('Please enter a valid salary period in YYYY-MM format');
      return;
    }
    try {
      setAllocating(true);
      const res = await PayrollService.allocateAdvances(selectedIds, targetPeriod);
      toast.success(`Allocated ${res.modifiedCount} advances to salary period ${targetPeriod}`);
      setShowAllocateModal(false);
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to allocate advances');
    } finally {
      setAllocating(false);
    }
  };

  // Unallocate
  const handleUnallocate = async (adv: AdvanceRecord) => {
    if (!window.confirm(`Unallocate this ₹${adv.amount} advance from salary period ${adv.allocatedSalaryPeriod}?`))
      return;
    try {
      await PayrollService.unallocateAdvance(adv._id);
      toast.success('Advance unallocated from period');
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to unallocate advance');
    }
  };

  // Delete Advance Entry
  const handleDeleteAdvance = async () => {
    if (!advanceToDelete) return;
    try {
      setDeleting(true);
      await PayrollService.deleteAdvance(advanceToDelete._id);
      toast.success('Advance entry deleted successfully');
      setSelectedIds((prev) => prev.filter((id) => id !== advanceToDelete._id));
      setAdvanceToDelete(null);
      await loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to delete advance entry');
    } finally {
      setDeleting(false);
    }
  };

  // Create Standalone Advance
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdvanceData.employeeId) {
      toast.error('Please select an employee');
      return;
    }
    if (!newAdvanceData.amount || newAdvanceData.amount <= 0) {
      toast.error('Please enter a valid advance amount');
      return;
    }
    try {
      setAdding(true);
      await PayrollService.createAdvance({
        ...newAdvanceData,
        allocatedSalaryPeriod: newAdvanceData.allocatedSalaryPeriod?.trim() || undefined,
      });
      toast.success('Advance registered successfully');
      setShowAddModal(false);
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to record advance');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
            <IndianRupee className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-amber-400'}`} />
            <span>Advance / Upad Ledger</span>
          </h2>
          <p className={`text-xs sm:text-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Track worker advances (Upad), audit source logs, and allocate deductions to monthly salary periods.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAllocateModal(true)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs transition-colors shadow-sm ${
                isLight
                  ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20'
              }`}
            >
              <CheckSquare className="w-4 h-4" />
              <span>Allocate Selected ({selectedIds.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (employees.length > 0) {
                setNewAdvanceData((prev) => ({ ...prev, employeeId: employees[0]._id }));
              }
              setShowAddModal(true);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs transition-colors shadow-sm ${
              isLight
                ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                : 'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white shadow-lg shadow-amber-600/20'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Record Standalone Upad</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className={`border rounded-xl p-3.5 ${
          isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
            Total Advances
          </p>
          <p className={`text-xl font-bold mt-1 ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
            {summary.totalCount}
          </p>
        </div>
        <div className={`border rounded-xl p-3.5 ${
          isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${isLight ? 'text-amber-900' : 'text-amber-400'}`}>
            Total Upad Amount
          </p>
          <p className={`text-xl font-bold mt-1 ${isLight ? 'text-amber-800' : 'text-amber-400'}`}>
            ₹{summary.totalAmt.toLocaleString('en-IN')}
          </p>
        </div>
        <div className={`border rounded-xl p-3.5 ${
          isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${isLight ? 'text-emerald-800' : 'text-emerald-400'}`}>
            Allocated to Salary
          </p>
          <p className={`text-xl font-bold mt-1 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
            ₹{summary.allocatedAmt.toLocaleString('en-IN')}
          </p>
        </div>
        <div className={`border rounded-xl p-3.5 ${
          isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${isLight ? 'text-[#92714F]' : 'text-cyan-400'}`}>
            Pending Allocation
          </p>
          <p className={`text-xl font-bold mt-1 ${isLight ? 'text-[#49372B]' : 'text-cyan-400'}`}>
            ₹{summary.unallocatedAmt.toLocaleString('en-IN')}{' '}
            <span className={`text-xs font-normal ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              ({summary.unallocatedCount} records)
            </span>
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className={`border rounded-2xl p-4 shadow-sm flex flex-wrap items-center gap-3 ${
        isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
      }`}>
        <div>
          <select
            value={allocationFilter}
            onChange={(e) => setAllocationFilter(e.target.value)}
            className={`border rounded-xl px-3 py-2 text-xs focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] font-medium focus:border-[#49372B]'
                : 'bg-slate-950 border-slate-700/80 text-slate-200 focus:border-amber-500'
            }`}
          >
            <option value="ALL">All Allocation Status</option>
            <option value="UNALLOCATED">Pending Allocation</option>
            <option value="ALLOCATED">Allocated to Salary</option>
          </select>
        </div>

        <div>
          <select
            value={employeeFilter}
            onChange={(e) => setEmployeeFilter(e.target.value)}
            className={`border rounded-xl px-3 py-2 text-xs focus:outline-none max-w-[200px] ${
              isLight
                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] font-medium focus:border-[#49372B]'
                : 'bg-slate-950 border-slate-700/80 text-slate-200 focus:border-amber-500'
            }`}
          >
            <option value="">All Employees</option>
            {employees.map((emp) => (
              <option key={emp._id} value={emp._id}>
                {emp.name} ({emp.employeeId})
              </option>
            ))}
          </select>
        </div>

        <div className={`flex items-center gap-2 border rounded-xl px-3 py-1.5 text-xs ${
          isLight ? 'bg-[#FAF8F5] border-[#D8CEC3]' : 'bg-slate-950 border-slate-700/80'
        }`}>
          <span className={isLight ? 'text-[#6B5B52] font-medium' : 'text-slate-400'}>Period:</span>
          <input
            type="month"
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className={`bg-transparent focus:outline-none cursor-pointer ${
              isLight ? 'text-[#30251F] font-semibold' : 'text-slate-200'
            }`}
          />
          {periodFilter && (
            <button
              type="button"
              onClick={() => setPeriodFilter('')}
              className={isLight ? 'text-[#92714F] hover:text-[#30251F]' : 'text-slate-500 hover:text-white'}
            >
              ×
            </button>
          )}
        </div>

        <div className="flex-1 min-w-[200px] relative">
          <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${
            isLight ? 'text-[#92714F]' : 'text-slate-500'
          }`} />
          <input
            type="text"
            placeholder="Search worker or notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`w-full pl-9 pr-3 py-2 border rounded-xl text-xs focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] placeholder:text-[#92714F] focus:border-[#49372B]'
                : 'bg-slate-950 border-slate-700/80 text-slate-200 placeholder:text-slate-500 focus:border-amber-500'
            }`}
          />
        </div>

        {summary.unallocatedCount > 0 && (
          <button
            type="button"
            onClick={handleSelectAllUnallocated}
            className={`text-xs font-semibold underline shrink-0 ${
              isLight ? 'text-[#49372B] hover:text-[#30251F]' : 'text-amber-400 hover:text-amber-300'
            }`}
          >
            {selectedIds.length === summary.unallocatedCount ? 'Deselect All' : 'Select All Pending'}
          </button>
        )}

        <ViewModeToggle mode={viewMode} onChange={setViewMode} className="shrink-0" />
      </div>

      {/* Table */}
      {loading ? (
        <div className={`flex flex-col items-center justify-center py-20 border rounded-2xl ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/50 border-slate-800'
        }`}>
          <Loader2 className={`w-8 h-8 animate-spin mb-3 ${isLight ? 'text-[#49372B]' : 'text-amber-400'}`} />
          <p className={`text-sm ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Loading advances ledger...</p>
        </div>
      ) : filteredAdvances.length === 0 ? (
        <div className={`flex flex-col items-center justify-center py-16 border rounded-2xl text-center px-4 ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/50 border-slate-800'
        }`}>
          <CreditCard className={`w-12 h-12 mb-3 ${isLight ? 'text-[#92714F]' : 'text-slate-600'}`} />
          <h3 className={`text-base font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>No advances found</h3>
          <p className={`text-xs max-w-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
            Advances entered on Daily Attendance Sheets or added standalone will appear here.
          </p>
        </div>
      ) : viewMode === 'card' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filteredAdvances.map((adv) => {
            const emp =
              typeof adv.employeeId === 'object' && adv.employeeId !== null
                ? adv.employeeId
                : { name: 'Unknown', employeeId: '—', role: 'OTHER' };
            const isChecked = selectedIds.includes(adv._id);

            return (
              <div
                key={adv._id}
                className={`border rounded-2xl p-4 space-y-3 shadow-sm transition-colors ${
                  isChecked
                    ? isLight
                      ? 'bg-[#FAF8F5] border-[#49372B]'
                      : 'bg-indigo-950/25 border-indigo-500/40'
                    : isLight
                      ? 'bg-white border-[#E6E0D8]'
                      : 'bg-slate-900 border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    {adv.status !== 'CANCELLED' && !adv.isAllocated && (
                      <button
                        type="button"
                        onClick={() => handleToggleSelect(adv._id)}
                        className="mt-0.5 cursor-pointer"
                      >
                        {isChecked ? (
                          <CheckSquare className={`w-4 h-4 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
                        ) : (
                          <Square className={`w-4 h-4 ${isLight ? 'text-[#8A786E]' : 'text-slate-600'}`} />
                        )}
                      </button>
                    )}
                    <div>
                      <div className={`font-semibold text-sm ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{emp.name}</div>
                      <div className={`font-mono text-[11px] ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>
                        {emp.employeeId} · {adv.advanceDate ? adv.advanceDate.slice(0, 10) : '—'}
                      </div>
                    </div>
                  </div>
                  <div className={`font-mono font-bold text-base ${isLight ? 'text-amber-900' : 'text-amber-400'}`}>
                    ₹{adv.amount.toLocaleString('en-IN')}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className={`px-2 py-0.5 rounded border font-semibold ${
                    adv.source === 'DAILY_ATTENDANCE'
                      ? isLight ? 'text-[#49372B] bg-[#FAF8F5] border-[#D8CEC3]' : 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20'
                      : isLight ? 'text-amber-900 bg-amber-50 border-amber-300' : 'text-amber-400 bg-amber-500/10 border-amber-500/20'
                  }`}>
                    {adv.source === 'DAILY_ATTENDANCE' ? `Attendance (${adv.shift || 'Sheet'})` : 'Standalone'}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full border font-bold ${
                    adv.status === 'CANCELLED'
                      ? isLight ? 'bg-rose-50 text-rose-800 border-rose-300' : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                      : adv.isAllocated
                        ? isLight ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : isLight ? 'bg-amber-50 text-amber-900 border-amber-300' : 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30'
                  }`}>
                    {adv.status === 'CANCELLED' ? 'Cancelled' : adv.isAllocated ? 'Allocated' : 'Pending'}
                  </span>
                  {adv.allocatedSalaryPeriod && (
                    <span className={`font-mono font-semibold ${isLight ? 'text-[#49372B]' : 'text-indigo-300'}`}>
                      {adv.allocatedSalaryPeriod}
                    </span>
                  )}
                </div>

                {adv.notes && (
                  <p className={`text-xs italic ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{adv.notes}</p>
                )}

                <div className={`pt-2 border-t flex items-center justify-end gap-3 ${
                  isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                }`}>
                  {adv.status !== 'CANCELLED' && adv.isAllocated && (
                    <button
                      type="button"
                      onClick={() => handleUnallocate(adv)}
                      className={`text-xs underline font-semibold cursor-pointer ${
                        isLight ? 'text-rose-700 hover:text-rose-900' : 'text-rose-400 hover:text-rose-300'
                      }`}
                    >
                      Unallocate
                    </button>
                  )}
                  {adv.status !== 'CANCELLED' && !adv.isAllocated && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedIds([adv._id]);
                        setShowAllocateModal(true);
                      }}
                      className={`text-xs underline font-semibold cursor-pointer ${
                        isLight ? 'text-[#49372B] hover:text-[#30251F]' : 'text-indigo-400 hover:text-indigo-300'
                      }`}
                    >
                      Allocate
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAdvanceToDelete(adv)}
                    className={`p-1 rounded-lg transition-colors cursor-pointer ${
                      isLight
                        ? 'text-[#8A786E] hover:text-rose-700 hover:bg-rose-50'
                        : 'text-slate-400 hover:text-rose-400 hover:bg-rose-500/10'
                    }`}
                    title="Delete advance entry"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={`border rounded-2xl overflow-hidden shadow-sm ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
        }`}>
          <div className="overflow-x-auto">
            <table className={`w-full text-left text-sm ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
              <thead className={`text-xs uppercase tracking-wider border-b ${
                isLight
                  ? 'bg-[#FAF8F5] text-[#92714F] border-[#E6E0D8]'
                  : 'bg-slate-950/80 text-slate-400 border-slate-800'
              }`}>
                <tr>
                  <th className="py-3 px-3 w-10 text-center">
                    <span className="sr-only">Select</span>
                  </th>
                  <th className="py-3 px-4 font-semibold">Advance Date</th>
                  <th className="py-3 px-4 font-semibold">Employee</th>
                  <th className="py-3 px-4 font-semibold">Source</th>
                  <th className="py-3 px-4 font-semibold text-right">Amount</th>
                  <th className="py-3 px-4 font-semibold text-center">Allocation Status</th>
                  <th className="py-3 px-4 font-semibold">Salary Period</th>
                  <th className="py-3 px-4 font-semibold">Notes</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className={`divide-y text-xs ${
                isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'
              }`}>
                {filteredAdvances.map((adv) => {
                  const emp =
                    typeof adv.employeeId === 'object' && adv.employeeId !== null
                      ? adv.employeeId
                      : { name: 'Unknown', employeeId: '—', role: 'OTHER' };

                  const isChecked = selectedIds.includes(adv._id);

                  return (
                    <tr
                      key={adv._id}
                      className={`transition-colors ${
                        isChecked
                          ? isLight
                            ? 'bg-[#FAF8F5]'
                            : 'bg-indigo-950/20'
                          : isLight
                          ? 'hover:bg-[#FAF8F5]/80'
                          : 'hover:bg-slate-800/30'
                      }`}
                    >
                      {/* Checkbox (only enable if unallocated and active) */}
                      <td className="py-3 px-3 text-center">
                        {adv.status === 'CANCELLED' ? (
                          <span className={isLight ? 'text-[#8A786E]' : 'text-slate-600'}>—</span>
                        ) : !adv.isAllocated ? (
                          <button
                            type="button"
                            onClick={() => handleToggleSelect(adv._id)}
                            className={isLight ? 'text-[#49372B] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}
                          >
                            {isChecked ? (
                              <CheckSquare className={`w-4 h-4 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
                            ) : (
                              <Square className={`w-4 h-4 ${isLight ? 'text-[#8A786E]' : 'text-slate-600'}`} />
                            )}
                          </button>
                        ) : (
                          <CheckCircle2 className={`w-4 h-4 mx-auto ${isLight ? 'text-emerald-700' : 'text-emerald-500/40'}`} />
                        )}
                      </td>

                      {/* Date */}
                      <td className={`py-3 px-4 font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                        {adv.advanceDate ? adv.advanceDate.slice(0, 10) : '—'}
                      </td>

                      {/* Employee */}
                      <td className="py-3 px-4">
                        <div className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{emp.name}</div>
                        <div className={`font-mono text-[11px] font-medium ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>{emp.employeeId}</div>
                      </td>

                      {/* Source */}
                      <td className="py-3 px-4">
                        {adv.source === 'DAILY_ATTENDANCE' ? (
                          <span className={`inline-flex items-center gap-1 text-[11px] font-semibold border px-2 py-0.5 rounded ${
                            isLight
                              ? 'text-[#49372B] bg-[#FAF8F5] border-[#D8CEC3]'
                              : 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20'
                          }`}>
                            Attendance ({adv.shift || 'Sheet'})
                          </span>
                        ) : (
                          <span className={`inline-flex items-center gap-1 text-[11px] font-semibold border px-2 py-0.5 rounded ${
                            isLight
                              ? 'text-amber-900 bg-amber-50 border-amber-300'
                              : 'text-amber-400 bg-amber-500/10 border-amber-500/20'
                          }`}>
                            Standalone
                          </span>
                        )}
                      </td>

                      {/* Amount */}
                      <td className={`py-3 px-4 text-right font-mono font-bold text-sm ${
                        isLight ? 'text-amber-900' : 'text-amber-400'
                      }`}>
                        ₹{adv.amount.toLocaleString('en-IN')}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 text-center">
                        {adv.status === 'CANCELLED' ? (
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            isLight
                              ? 'bg-rose-50 text-rose-800 border-rose-300'
                              : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                          }`}>
                            Cancelled
                          </span>
                        ) : adv.isAllocated ? (
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            isLight
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          }`}>
                            <CheckCircle2 className="w-3 h-3" /> Allocated
                          </span>
                        ) : (
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            isLight
                              ? 'bg-amber-50 text-amber-900 border-amber-300'
                              : 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30'
                          }`}>
                            <Clock className="w-3 h-3" /> Pending
                          </span>
                        )}
                      </td>

                      {/* Salary Period */}
                      <td className="py-3 px-4 font-mono font-semibold">
                        {adv.allocatedSalaryPeriod ? (
                          <span className={isLight ? 'text-[#49372B]' : 'text-indigo-300'}>{adv.allocatedSalaryPeriod}</span>
                        ) : (
                          <span className={isLight ? 'text-[#8A786E]' : 'text-slate-600'}>—</span>
                        )}
                      </td>

                      {/* Notes */}
                      <td className={`py-3 px-4 italic ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                        {adv.notes || '—'}
                      </td>

                      {/* Action */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {adv.status === 'CANCELLED' ? (
                            <button
                              type="button"
                              onClick={() => setAdvanceToDelete(adv)}
                              className={`p-1 rounded-lg transition-colors ${
                                isLight
                                  ? 'text-[#8A786E] hover:text-rose-700 hover:bg-rose-50'
                                  : 'text-slate-400 hover:text-rose-400 hover:bg-rose-500/10'
                              }`}
                              title="Delete cancelled advance entry"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ) : adv.isAllocated ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleUnallocate(adv)}
                                className={`text-xs underline font-semibold ${
                                  isLight
                                    ? 'text-rose-700 hover:text-rose-900'
                                    : 'text-rose-400 hover:text-rose-300'
                                }`}
                              >
                                Unallocate
                              </button>
                              <button
                                type="button"
                                onClick={() => setAdvanceToDelete(adv)}
                                className={`p-1 rounded-lg transition-colors ${
                                  isLight
                                    ? 'text-[#8A786E] hover:text-rose-700 hover:bg-rose-50'
                                    : 'text-slate-400 hover:text-rose-400 hover:bg-rose-500/10'
                                }`}
                                title="Delete advance entry"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedIds([adv._id]);
                                  setShowAllocateModal(true);
                                }}
                                className={`text-xs underline font-semibold ${
                                  isLight
                                    ? 'text-[#49372B] hover:text-[#30251F]'
                                    : 'text-indigo-400 hover:text-indigo-300'
                                }`}
                              >
                                Allocate
                              </button>
                              <button
                                type="button"
                                onClick={() => setAdvanceToDelete(adv)}
                                className={`p-1 rounded-lg transition-colors ${
                                  isLight
                                    ? 'text-[#8A786E] hover:text-rose-700 hover:bg-rose-50'
                                    : 'text-slate-400 hover:text-rose-400 hover:bg-rose-500/10'
                                }`}
                                title="Delete advance entry"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── ALLOCATE MODAL ──────────────────────────────────────────────────── */}
      {showAllocateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className={`border rounded-2xl w-full max-w-md p-6 shadow-2xl relative ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
          }`}>
            <div className={`flex items-center justify-between pb-3 border-b ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}>
              <div className="flex items-center gap-2">
                <div className={`p-2 rounded-xl border ${
                  isLight
                    ? 'bg-[#FAF8F5] text-[#49372B] border-[#D8CEC3]'
                    : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
                }`}>
                  <CheckSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`font-bold text-base ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Allocate Advances to Period</h3>
                  <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{selectedIds.length} advances selected</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAllocateModal(false)}
                className={`p-1 ${isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAllocateSubmit} className="space-y-4 mt-4">
              <div className={`p-3 border rounded-xl text-xs leading-relaxed ${
                isLight
                  ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B]'
                  : 'bg-indigo-500/10 border-indigo-500/20 text-indigo-300'
              }`}>
                Allocating advances marks them as deductible for the chosen monthly salary calculation period.
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                  Salary Month / Period (YYYY-MM) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="month"
                  required
                  value={targetPeriod}
                  onChange={(e) => setTargetPeriod(e.target.value)}
                  className={`w-full px-3.5 py-2.5 border rounded-xl text-sm focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                      : 'bg-slate-950 border-slate-700 rounded-xl text-slate-200 focus:border-indigo-500'
                  }`}
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAllocateModal(false)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors border ${
                    isLight
                      ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={allocating}
                  className={`inline-flex items-center gap-2 px-5 py-2 text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 shadow-sm ${
                    isLight
                      ? 'bg-[#49372B] hover:bg-[#30251F]'
                      : 'bg-indigo-600 hover:bg-indigo-500'
                  }`}
                >
                  {allocating && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Confirm Allocation</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── ADD STANDALONE UPAD MODAL ────────────────────────────────────────── */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className={`border rounded-2xl w-full max-w-md p-6 shadow-2xl relative ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
          }`}>
            <div className={`flex items-center justify-between pb-3 border-b ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}>
              <div className="flex items-center gap-2">
                <div className={`p-2 rounded-xl border ${
                  isLight
                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                    : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                }`}>
                  <PlusCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`font-bold text-base ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Record Standalone Upad</h3>
                  <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Cash or bank transfer advance</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className={`p-1 ${isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4 mt-4">
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                  Employee <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={newAdvanceData.employeeId}
                  onChange={(e) => setNewAdvanceData({ ...newAdvanceData, employeeId: e.target.value })}
                  className={`w-full px-3 py-2 border rounded-xl text-xs focus:outline-none cursor-pointer ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] font-medium focus:border-[#49372B]'
                      : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-amber-500'
                  }`}
                >
                  {employees.map((emp) => (
                    <option key={emp._id} value={emp._id}>
                      {emp.name} ({emp.employeeId} — {ROLE_DISPLAY_NAMES[emp.role] || emp.role})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                    Advance Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={newAdvanceData.advanceDate}
                    onChange={(e) => setNewAdvanceData({ ...newAdvanceData, advanceDate: e.target.value })}
                    className={`w-full px-3 py-2 border rounded-xl text-xs focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] font-medium focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-amber-500'
                    }`}
                  />
                </div>

                <div>
                  <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                    Amount (₹) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={newAdvanceData.amount}
                    onChange={(e) => setNewAdvanceData({ ...newAdvanceData, amount: parseFloat(e.target.value) || 0 })}
                    className={`w-full px-3 py-2 border rounded-xl text-xs font-mono font-bold focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#D8CEC3] text-amber-900 focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-700 text-amber-300 focus:border-amber-500'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                  Allocate to Period Now (Optional)
                </label>
                <input
                  type="month"
                  placeholder="YYYY-MM (e.g. 2026-10)"
                  value={newAdvanceData.allocatedSalaryPeriod || ''}
                  onChange={(e) => setNewAdvanceData({ ...newAdvanceData, allocatedSalaryPeriod: e.target.value })}
                  className={`w-full px-3 py-2 border rounded-xl text-xs focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                      : 'bg-slate-950 border-slate-700 text-slate-200 focus:outline-none'
                  }`}
                />
                <p className={`text-[10px] mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
                  Leave blank to keep unallocated. You can allocate it later anytime.
                </p>
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                  Notes / Reason
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Emergency medical advance, festival bonus advance..."
                  value={newAdvanceData.notes || ''}
                  onChange={(e) => setNewAdvanceData({ ...newAdvanceData, notes: e.target.value })}
                  className={`w-full px-3 py-2 border rounded-xl text-xs focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] placeholder:text-[#92714F] focus:border-[#49372B]'
                      : 'bg-slate-950 border-slate-700 text-slate-200 focus:outline-none'
                  }`}
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors border ${
                    isLight
                      ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adding}
                  className={`inline-flex items-center gap-2 px-5 py-2 text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 shadow-sm ${
                    isLight
                      ? 'bg-[#49372B] hover:bg-[#30251F]'
                      : 'bg-amber-600 hover:bg-amber-500'
                  }`}
                >
                  {adding && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Save Upad</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── DELETE CONFIRMATION MODAL ─────────────────────────────────────── */}
      {advanceToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className={`border rounded-2xl w-full max-w-md p-6 shadow-2xl relative ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
          }`}>
            <div className={`flex items-center justify-between pb-3 border-b ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}>
              <div className="flex items-center gap-2">
                <div className={`p-2 rounded-xl border ${
                  isLight
                    ? 'bg-rose-50 text-rose-800 border-rose-300'
                    : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                }`}>
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`font-bold text-base ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Delete Advance Entry</h3>
                  <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Confirm permanent deletion of Upad record</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAdvanceToDelete(null)}
                className={`p-1 ${isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}`}
                disabled={deleting}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 mt-4">
              {/* Record Summary Box */}
              <div className={`p-3 border rounded-xl space-y-2 text-xs ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/70 border-slate-800'
              }`}>
                <div className="flex justify-between items-center">
                  <span className={isLight ? 'text-[#6B5B52]' : 'text-slate-400'}>Employee:</span>
                  <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                    {typeof advanceToDelete.employeeId === 'object'
                      ? `${advanceToDelete.employeeId.name} (${advanceToDelete.employeeId.employeeId})`
                      : 'Employee'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className={isLight ? 'text-[#6B5B52]' : 'text-slate-400'}>Advance Amount:</span>
                  <span className={`font-bold font-mono text-sm ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
                    ₹{advanceToDelete.amount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className={isLight ? 'text-[#6B5B52]' : 'text-slate-400'}>Advance Date:</span>
                  <span className={`font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                    {formatDateDDMMYY(advanceToDelete.advanceDate)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className={isLight ? 'text-[#6B5B52]' : 'text-slate-400'}>Source:</span>
                  <span className={`font-semibold ${isLight ? 'text-[#49372B]' : 'text-indigo-300'}`}>
                    {advanceToDelete.source === 'DAILY_ATTENDANCE' ? 'Daily Attendance Sheet' : 'Direct Advance'}
                  </span>
                </div>
                {advanceToDelete.notes && (
                  <div className="flex justify-between items-center">
                    <span className={isLight ? 'text-[#6B5B52]' : 'text-slate-400'}>Notes:</span>
                    <span className={`italic ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>{advanceToDelete.notes}</span>
                  </div>
                )}
              </div>

              {/* Warnings based on status */}
              {advanceToDelete.isAllocated && (
                <div className={`p-3 border rounded-xl flex items-start gap-2.5 text-xs ${
                  isLight
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
                }`}>
                  <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${isLight ? 'text-amber-800' : 'text-amber-400'}`} />
                  <div>
                    <p className="font-bold">Allocated to Period {advanceToDelete.allocatedSalaryPeriod}</p>
                    <p className={`text-[11px] mt-0.5 ${isLight ? 'text-amber-800' : 'text-slate-400'}`}>
                      Deleting this entry will remove the deduction from that period's salary statement.
                    </p>
                  </div>
                </div>
              )}

              {advanceToDelete.source === 'DAILY_ATTENDANCE' && (
                <div className={`p-3 border rounded-xl flex items-start gap-2.5 text-xs ${
                  isLight
                    ? 'bg-slate-100 border-slate-300 text-[#49372B]'
                    : 'bg-blue-500/10 border-blue-500/20 text-blue-300'
                }`}>
                  <Clock className={`w-4 h-4 shrink-0 mt-0.5 ${isLight ? 'text-[#49372B]' : 'text-blue-400'}`} />
                  <div>
                    <p className="font-bold">Linked to Attendance Sheet</p>
                    <p className={`text-[11px] mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                      Deleting this advance will automatically reset the Upad amount on that attendance sheet to ₹0.
                    </p>
                  </div>
                </div>
              )}

              <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                Are you sure you want to permanently delete this advance record? This action cannot be undone.
              </p>

              <div className={`flex items-center justify-end gap-3 pt-2 border-t ${
                isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
              }`}>
                <button
                  type="button"
                  onClick={() => setAdvanceToDelete(null)}
                  disabled={deleting}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors border disabled:opacity-50 ${
                    isLight
                      ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteAdvance}
                  disabled={deleting}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 shadow-sm"
                >
                  {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{deleting ? 'Deleting...' : 'Delete Entry'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
