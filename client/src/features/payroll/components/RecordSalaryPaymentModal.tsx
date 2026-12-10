import React, { useState, useEffect } from 'react';
import { X, DollarSign, Calendar, CreditCard, CheckCircle2, Loader2, Download } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { PayrollService } from '../services/payroll.service';
import type { SalaryReportItem } from '../types/payroll.types';
import { SalaryPaymentMethod, ROLE_DISPLAY_NAMES } from '../types/payroll.types';
import { toast } from 'sonner';

interface RecordSalaryPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: SalaryReportItem | null;
  period: string; // YYYY-MM
  onPaymentSuccess: () => void;
  onGenerateSlip?: (emp: SalaryReportItem) => void;
}

export const RecordSalaryPaymentModal: React.FC<RecordSalaryPaymentModalProps> = ({
  isOpen,
  onClose,
  employee,
  period,
  onPaymentSuccess,
  onGenerateSlip,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<SalaryPaymentMethod>(SalaryPaymentMethod.CASH);
  const [amount, setAmount] = useState<string>('');
  const [transactionReference, setTransactionReference] = useState('');
  const [chequeNumber, setChequeNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [justRecorded, setJustRecorded] = useState(false);

  // Compute outstanding balance
  const netPayable = employee?.salary.netPayable || 0;
  const alreadyPaid = employee?.salary.totalPaid || 0;
  const remainingBalance = employee?.salary.remainingBalance !== undefined
    ? employee.salary.remainingBalance
    : Math.max(0, Number((netPayable - alreadyPaid).toFixed(2)));

  useEffect(() => {
    if (isOpen && employee) {
      setPaymentDate(new Date().toISOString().slice(0, 10));
      setPaymentMethod(SalaryPaymentMethod.CASH);
      setAmount(remainingBalance > 0 ? remainingBalance.toFixed(2) : '0.00');
      setTransactionReference('');
      setChequeNumber('');
      setNotes('');
      setJustRecorded(false);
    }
  }, [isOpen, employee, remainingBalance]);

  if (!isOpen || !employee) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(amount);
    if (isNaN(num) || !Number.isFinite(num) || num <= 0) {
      toast.error('Payment amount must be greater than zero');
      return;
    }

    if (num > remainingBalance + 0.01) {
      toast.error(`Amount exceeds remaining payable balance of ₹${remainingBalance.toFixed(2)}`);
      return;
    }

    try {
      setSubmitting(true);
      await PayrollService.recordSalaryPayment({
        employeeId: employee.employeeId,
        period,
        paymentDate,
        paymentMethod,
        amount: num,
        transactionReference: transactionReference.trim() || undefined,
        chequeNumber: chequeNumber.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      toast.success(
        `Recorded ₹${num.toFixed(2)} payment for ${employee.name} (${num >= remainingBalance - 0.01 ? 'PAID' : 'PARTIALLY PAID'})`,
      );
      setJustRecorded(true);
      onPaymentSuccess();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to record salary payment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className={`relative border rounded-3xl shadow-2xl max-w-xl w-full overflow-hidden ${
          isLight
            ? 'bg-white border-[#E6E0D8] text-[#30251F]'
            : 'bg-slate-900 border-slate-800 text-slate-200'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`flex items-center justify-between px-6 py-4 border-b ${
          isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
        }`}>
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-xl border ${
              isLight
                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B]'
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
            }`}>
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`font-bold text-base ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Record Salary Payment</h3>
              <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                Period: <span className={`font-semibold ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}>{period}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1 rounded-lg transition-colors ${
              isLight
                ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#FAF8F5]'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {justRecorded ? (
          // Success State with Salary Slip Action
          <div className="p-8 flex flex-col items-center justify-center text-center space-y-4">
            <div className={`w-16 h-16 rounded-full border flex items-center justify-center ${
              isLight
                ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
            }`}>
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div>
              <h4 className={`text-lg font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Payment Recorded Successfully</h4>
              <p className={`text-xs mt-1 max-w-sm ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                Payment for <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{employee.name}</span> has been saved and reconciled.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-4">
              {onGenerateSlip && (
                <button
                  type="button"
                  onClick={() => {
                    onGenerateSlip(employee);
                  }}
                  className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors shadow-sm ${
                    isLight
                      ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20'
                  }`}
                >
                  <Download className="w-4 h-4" />
                  <span>Generate Salary Slip (PDF)</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors border ${
                  isLight
                    ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                }`}
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Employee Summary Card */}
              <div className={`p-3.5 border rounded-2xl flex items-center justify-between gap-4 ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/70 border-slate-800'
              }`}>
                <div className="flex items-center gap-3">
                  <div className={`w-11 h-11 rounded-full border overflow-hidden flex items-center justify-center font-bold text-xs shrink-0 ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B]'
                      : 'bg-slate-800 border-slate-700 text-emerald-400'
                  }`}>
                    {employee.photoUrl || employee.photo ? (
                      <img
                        src={employee.photoUrl || employee.photo}
                        alt={employee.name}
                        onError={(e) => {
                          (e.currentTarget as HTMLElement).style.display = 'none';
                        }}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      employee.name.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div>
                    <h4 className={`font-bold text-sm ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{employee.name}</h4>
                    <div className={`flex items-center gap-2 text-xs mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                      <span className={`font-mono font-medium ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>{employee.employeeCode}</span>
                      <span>•</span>
                      <span>{ROLE_DISPLAY_NAMES[employee.role] || employee.role}</span>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <span className={`text-[10px] uppercase font-semibold block ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                    Outstanding Balance
                  </span>
                  <span className={`text-base font-bold font-mono ${isLight ? 'text-amber-900' : 'text-amber-400'}`}>
                    ₹{remainingBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Salary Breakdown Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className={`p-2.5 border rounded-xl ${
                  isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950/40 border-slate-800/80'
                }`}>
                  <span className={`text-[10px] block ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Gross Earned</span>
                  <span className={`font-bold font-mono ${isLight ? 'text-[#49372B]' : 'text-blue-400'}`}>
                    ₹{employee.salary.grossSalary.toFixed(2)}
                  </span>
                </div>
                <div className={`p-2.5 border rounded-xl ${
                  isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950/40 border-slate-800/80'
                }`}>
                  <span className={`text-[10px] block ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Upad in Month</span>
                  <span className={`font-bold font-mono ${isLight ? 'text-amber-900' : 'text-amber-400'}`}>
                    ₹{employee.salary.upadPaidInPeriod.toFixed(2)}
                  </span>
                </div>
                <div className={`p-2.5 border rounded-xl ${
                  isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950/40 border-slate-800/80'
                }`}>
                  <span className={`text-[10px] block ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Adv. Deduction</span>
                  <span className={`font-bold font-mono ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
                    ₹{employee.salary.advanceDeduction.toFixed(2)}
                  </span>
                </div>
                <div className={`p-2.5 border rounded-xl ${
                  isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950/40 border-slate-800/80'
                }`}>
                  <span className={`text-[10px] block ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Net Payable</span>
                  <span className={`font-bold font-mono ${isLight ? 'text-emerald-800' : 'text-emerald-400'}`}>
                    ₹{netPayable.toFixed(2)}
                  </span>
                </div>
              </div>

              {alreadyPaid > 0 && (
                <div className={`p-2.5 border rounded-xl flex items-center justify-between text-xs font-semibold ${
                  isLight
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
                }`}>
                  <span>Previously Paid: ₹{alreadyPaid.toFixed(2)}</span>
                  <span>Remaining: ₹{remainingBalance.toFixed(2)}</span>
                </div>
              )}

              {/* Input Fields */}
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Payment Date */}
                  <div>
                    <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                      Payment Date <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <span className={`absolute left-3 top-2.5 ${isLight ? 'text-[#49372B]' : 'text-slate-400'}`}>
                        <Calendar className="w-4 h-4" />
                      </span>
                      <input
                        type="date"
                        required
                        value={paymentDate}
                        onChange={(e) => setPaymentDate(e.target.value)}
                        className={`w-full border rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none ${
                          isLight
                            ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] font-medium focus:border-[#49372B]'
                            : 'bg-slate-950 border-slate-700/80 text-slate-200 focus:border-emerald-500'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Payment Method */}
                  <div>
                    <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                      Payment Method <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <span className={`absolute left-3 top-2.5 ${isLight ? 'text-[#49372B]' : 'text-slate-400'}`}>
                        <CreditCard className="w-4 h-4" />
                      </span>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value as SalaryPaymentMethod)}
                        className={`w-full border rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none cursor-pointer ${
                          isLight
                            ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] font-medium focus:border-[#49372B]'
                            : 'bg-slate-950 border-slate-700/80 text-slate-200 focus:border-emerald-500'
                        }`}
                      >
                        <option value={SalaryPaymentMethod.CASH}>Cash</option>
                        <option value={SalaryPaymentMethod.BANK_TRANSFER}>Bank Transfer (NEFT/RTGS/IMPS)</option>
                        <option value={SalaryPaymentMethod.UPI}>UPI (GooglePay/PhonePe/Paytm)</option>
                        <option value={SalaryPaymentMethod.CHEQUE}>Cheque</option>
                        <option value={SalaryPaymentMethod.OTHER}>Other</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Amount Paid */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className={`block text-xs font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                      Amount Paid (₹ INR) <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setAmount(remainingBalance.toFixed(2))}
                      className={`text-[11px] underline font-semibold ${
                        isLight
                          ? 'text-[#49372B] hover:text-[#30251F]'
                          : 'text-emerald-400 hover:text-emerald-300'
                      }`}
                    >
                      Fill Full Balance (₹{remainingBalance.toFixed(2)})
                    </button>
                  </div>
                  <div className="relative">
                    <span className={`absolute left-3 top-2 font-bold text-sm ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                      ₹
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={remainingBalance + 0.01}
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="Enter amount paid"
                      className={`w-full border rounded-xl pl-8 pr-3 py-2 text-sm font-mono font-bold focus:outline-none ${
                        isLight
                          ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                          : 'bg-slate-950 border-slate-700/80 text-white focus:border-emerald-500'
                      }`}
                    />
                  </div>
                </div>

                {/* Conditional References */}
                {(paymentMethod === SalaryPaymentMethod.BANK_TRANSFER || paymentMethod === SalaryPaymentMethod.UPI) && (
                  <div>
                    <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                      Transaction Reference / UTR Number
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={transactionReference}
                      onChange={(e) => setTransactionReference(e.target.value)}
                      placeholder="e.g. UTR / UPI Ref ID"
                      className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none ${
                        isLight
                          ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                          : 'bg-slate-950 border-slate-700/80 text-slate-200 focus:border-emerald-500'
                      }`}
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
                      maxLength={50}
                      value={chequeNumber}
                      onChange={(e) => setChequeNumber(e.target.value)}
                      placeholder="e.g. 6-digit cheque number"
                      className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none ${
                        isLight
                          ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                          : 'bg-slate-950 border-slate-700/80 text-slate-200 focus:border-emerald-500'
                      }`}
                    />
                  </div>
                )}

                {/* Notes */}
                <div>
                  <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                    Notes / Remarks (Optional)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Full settlement paid by cash, or partial advance salary..."
                    className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none resize-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] placeholder:text-[#92714F] focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-700/80 text-slate-200 focus:border-emerald-500'
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className={`px-6 py-4 border-t flex items-center justify-end gap-3 ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/80 border-slate-800'
            }`}>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className={`px-4 py-2 text-xs font-semibold rounded-xl transition-colors border ${
                  isLight
                    ? 'bg-white hover:bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`px-5 py-2 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors shadow-sm ${
                  isLight
                    ? 'bg-[#49372B] hover:bg-[#30251F]'
                    : 'bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-600/20'
                }`}
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm & Record Payment</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
