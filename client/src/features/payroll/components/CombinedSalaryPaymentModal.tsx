import React, { useState, useEffect, useCallback } from 'react';
import { X, Calendar, CreditCard, DollarSign, Loader2, Plus, Trash2, Layers } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { PayrollService } from '../services/payroll.service';
import type { SalaryReportItem } from '../types/payroll.types';
import { SalaryPaymentMethod, ROLE_DISPLAY_NAMES } from '../types/payroll.types';
import { toast } from 'sonner';

interface CombinedSalaryPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: SalaryReportItem[];
  currentPeriod: string; // YYYY-MM
  initialEmployeeId?: string;
  onPaymentSuccess: () => void;
}

function getPreviousPeriod(period: string): string {
  const [yStr, mStr] = period.split('-');
  const y = parseInt(yStr || '2026', 10);
  const m = parseInt(mStr || '1', 10);
  if (m <= 1) return `${y - 1}-12`;
  return `${y}-${String(m - 1).padStart(2, '0')}`;
}

function formatMonthLabel(period: string): string {
  const [yStr, mStr] = period.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1, 1);
  if (Number.isNaN(d.getTime())) return period;
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

export const CombinedSalaryPaymentModal: React.FC<CombinedSalaryPaymentModalProps> = ({
  isOpen,
  onClose,
  employees,
  currentPeriod,
  initialEmployeeId,
  onPaymentSuccess,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
  const [selectedPeriods, setSelectedPeriods] = useState<string[]>([]);
  const [monthToAdd, setMonthToAdd] = useState<string>('');

  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summary, setSummary] = useState<{
    months: Array<{
      period: string;
      grossSalary: number;
      advanceDeduction: number;
      netPayable: number;
      totalPaid: number;
      remainingBalance: number;
      paymentStatus: string;
    }>;
    totalNetPayable: number;
    totalPaid: number;
    totalRemainingBalance: number;
  } | null>(null);

  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<SalaryPaymentMethod>(SalaryPaymentMethod.CASH);
  const [amount, setAmount] = useState<string>('0.00');
  const [transactionReference, setTransactionReference] = useState('');
  const [chequeNumber, setChequeNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const prev = getPreviousPeriod(currentPeriod);
    setSelectedPeriods([prev, currentPeriod].sort());
    setMonthToAdd('');
    setSelectedEmployeeId(initialEmployeeId || employees[0]?.employeeId || '');
    setPaymentDate(new Date().toISOString().slice(0, 10));
    setPaymentMethod(SalaryPaymentMethod.CASH);
    setTransactionReference('');
    setChequeNumber('');
    setNotes('');
  }, [isOpen, currentPeriod, initialEmployeeId, employees]);

  const fetchSummary = useCallback(async () => {
    if (!isOpen || !selectedEmployeeId || selectedPeriods.length === 0) {
      setSummary(null);
      return;
    }
    try {
      setSummaryLoading(true);
      const res = await PayrollService.getCombinedSalarySummary(selectedEmployeeId, selectedPeriods);
      setSummary(res);
      setAmount(res.totalRemainingBalance > 0 ? res.totalRemainingBalance.toFixed(2) : '0.00');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load combined salary summary');
      setSummary(null);
    } finally {
      setSummaryLoading(false);
    }
  }, [isOpen, selectedEmployeeId, selectedPeriods]);

  useEffect(() => {
    void fetchSummary();
  }, [fetchSummary]);

  if (!isOpen) return null;

  const handleAddMonth = () => {
    if (!monthToAdd) return;
    if (selectedPeriods.includes(monthToAdd)) {
      toast.info(`${formatMonthLabel(monthToAdd)} is already selected`);
      return;
    }
    setSelectedPeriods((prev) => [...prev, monthToAdd].sort());
    setMonthToAdd('');
  };

  const handleRemoveMonth = (p: string) => {
    if (selectedPeriods.length <= 2) {
      toast.error('Select at least 2 months for combined salary payment');
      return;
    }
    setSelectedPeriods((prev) => prev.filter((item) => item !== p));
  };

  const totalRemaining = summary?.totalRemainingBalance ?? 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployeeId) {
      toast.error('Please select an employee');
      return;
    }
    if (selectedPeriods.length < 2) {
      toast.error('Please select at least 2 months');
      return;
    }
    const num = parseFloat(amount);
    if (Number.isNaN(num) || !Number.isFinite(num) || num <= 0) {
      toast.error('Payment amount must be greater than zero');
      return;
    }
    if (num > totalRemaining + 0.01) {
      toast.error(`Amount exceeds combined remaining due of ₹${totalRemaining.toFixed(2)}`);
      return;
    }

    try {
      setSubmitting(true);
      const res = await PayrollService.recordCombinedSalaryPayment({
        employeeId: selectedEmployeeId,
        periods: selectedPeriods,
        paymentDate,
        paymentMethod,
        amount: num,
        transactionReference: transactionReference.trim() || undefined,
        chequeNumber: chequeNumber.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      const empName = employees.find((emp) => emp.employeeId === selectedEmployeeId)?.name || 'Employee';
      toast.success(
        `Recorded combined payment of ₹${res.totalAllocated.toFixed(2)} for ${empName} across ${res.allocations.length} month(s)`,
      );
      onPaymentSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to record combined salary payment');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = `w-full px-3 py-2 rounded-xl text-xs border focus:outline-none ${
    isLight
      ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
      : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-emerald-500'
  }`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className={`relative border rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden ${
          isLight
            ? 'bg-white border-[#E6E0D8] text-[#30251F]'
            : 'bg-slate-900 border-slate-800 text-slate-200'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-6 py-4 border-b ${
            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-xl border ${
                isLight
                  ? 'bg-white border-[#D8CEC3] text-[#49372B]'
                  : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
              }`}
            >
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`font-bold text-base ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                Pay Combined Months Salary
              </h3>
              <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                Pay multiple months together (e.g. Nov + Dec) in a single transaction
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1 rounded-lg transition-colors ${
              isLight
                ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#EFECE6]'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Employee & Month Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                Select Employee <span className="text-rose-500">*</span>
              </label>
              <select
                value={selectedEmployeeId}
                onChange={(e) => setSelectedEmployeeId(e.target.value)}
                className={`${inputClass} cursor-pointer`}
                required
              >
                {employees.map((emp) => (
                  <option key={emp.employeeId} value={emp.employeeId}>
                    {emp.name} ({emp.employeeCode}) — {ROLE_DISPLAY_NAMES[emp.role] || emp.role}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                Add Month to Combine
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="month"
                  value={monthToAdd}
                  onChange={(e) => setMonthToAdd(e.target.value)}
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={handleAddMonth}
                  disabled={!monthToAdd}
                  className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold shrink-0 disabled:opacity-50 ${
                    isLight
                      ? 'bg-[#49372B] text-white hover:bg-[#30251F]'
                      : 'bg-emerald-600 text-white hover:bg-emerald-500'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </div>
          </div>

          {/* Selected Months Chips */}
          <div>
            <span className={`block text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              Selected Months ({selectedPeriods.length})
            </span>
            <div className="flex flex-wrap gap-2">
              {selectedPeriods.map((p) => (
                <span
                  key={p}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B]'
                      : 'bg-slate-800 border-slate-700 text-emerald-300'
                  }`}
                >
                  <Calendar className="w-3 h-3" />
                  <span>{formatMonthLabel(p)}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveMonth(p)}
                    className="ml-0.5 hover:text-rose-500 transition-colors"
                    title="Remove month"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Per-Month Breakdown Table */}
          <div
            className={`rounded-2xl border overflow-hidden ${
              isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-950/60'
            }`}
          >
            {summaryLoading ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Calculating combined dues...</span>
              </div>
            ) : summary ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className={`border-b uppercase text-[10px] ${
                    isLight ? 'bg-[#F5F1EB] border-[#E6E0D8] text-[#92714F]' : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}>
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Month</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Net Payable</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Paid</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Remaining Due</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800'}`}>
                    {summary.months.map((m) => (
                      <tr key={m.period}>
                        <td className="py-2 px-3 font-semibold">{formatMonthLabel(m.period)}</td>
                        <td className="py-2 px-3 text-right font-mono">₹{m.netPayable.toFixed(2)}</td>
                        <td className={`py-2 px-3 text-right font-mono ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                          ₹{m.totalPaid.toFixed(2)}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-mono font-bold ${
                            m.remainingBalance > 0
                              ? isLight
                                ? 'text-rose-700'
                                : 'text-rose-400'
                              : isLight
                                ? 'text-emerald-700'
                                : 'text-emerald-400'
                          }`}
                        >
                          ₹{m.remainingBalance.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                    <tr className={isLight ? 'bg-white font-bold' : 'bg-slate-900/80 font-bold'}>
                      <td className="py-2.5 px-3">Total Combined</td>
                      <td className="py-2.5 px-3 text-right font-mono">₹{summary.totalNetPayable.toFixed(2)}</td>
                      <td className={`py-2.5 px-3 text-right font-mono ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                        ₹{summary.totalPaid.toFixed(2)}
                      </td>
                      <td className={`py-2.5 px-3 text-right font-mono text-sm ${
                        totalRemaining > 0
                          ? isLight
                            ? 'text-rose-700'
                            : 'text-rose-400'
                          : isLight
                            ? 'text-emerald-700'
                            : 'text-emerald-400'
                      }`}>
                        ₹{totalRemaining.toFixed(2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-slate-400">
                Select an employee and months to view combined salary dues.
              </div>
            )}
          </div>

          {/* Payment Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                Payment Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                Payment Method <span className="text-rose-500">*</span>
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as SalaryPaymentMethod)}
                className={`${inputClass} cursor-pointer`}
              >
                <option value={SalaryPaymentMethod.CASH}>Cash</option>
                <option value={SalaryPaymentMethod.BANK_TRANSFER}>Bank Transfer</option>
                <option value={SalaryPaymentMethod.UPI}>UPI</option>
                <option value={SalaryPaymentMethod.CHEQUE}>Cheque</option>
                <option value={SalaryPaymentMethod.OTHER}>Other</option>
              </select>
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                Combined Amount (₹) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <DollarSign className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50" />
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={totalRemaining > 0 ? totalRemaining : undefined}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className={`${inputClass} pl-7 font-mono font-bold`}
                  required
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(paymentMethod === SalaryPaymentMethod.BANK_TRANSFER ||
              paymentMethod === SalaryPaymentMethod.UPI) && (
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                  Transaction Reference
                </label>
                <input
                  type="text"
                  value={transactionReference}
                  onChange={(e) => setTransactionReference(e.target.value)}
                  placeholder="UTR / UPI Ref No."
                  className={inputClass}
                />
              </div>
            )}

            {paymentMethod === SalaryPaymentMethod.CHEQUE && (
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                  Cheque Number
                </label>
                <input
                  type="text"
                  value={chequeNumber}
                  onChange={(e) => setChequeNumber(e.target.value)}
                  placeholder="Cheque No."
                  className={inputClass}
                />
              </div>
            )}

            <div className={paymentMethod === SalaryPaymentMethod.CASH || paymentMethod === SalaryPaymentMethod.OTHER ? 'sm:col-span-2' : ''}>
              <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Paid Nov + Dec combined salary"
                className={inputClass}
              />
            </div>
          </div>

          <div className={`flex items-center justify-end gap-2.5 pt-3 border-t ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className={`px-4 py-2 rounded-xl border text-xs font-semibold ${
                isLight
                  ? 'bg-white border-[#D8CEC3] text-[#6B5B52] hover:bg-[#FAF8F5]'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || summaryLoading || totalRemaining <= 0.01}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white disabled:opacity-50 ${
                isLight ? 'bg-[#49372B] hover:bg-[#30251F]' : 'bg-emerald-600 hover:bg-emerald-500'
              }`}
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CreditCard className="w-3.5 h-3.5" />}
              <span>Pay Combined Salary</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
