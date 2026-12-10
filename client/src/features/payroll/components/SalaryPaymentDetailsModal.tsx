import React, { useState } from 'react';
import { X, CheckCircle2, AlertCircle, Clock, Download, Plus, Trash2, Loader2, CreditCard } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { PayrollService } from '../services/payroll.service';
import type { SalaryReportItem } from '../types/payroll.types';
import { ROLE_DISPLAY_NAMES } from '../types/payroll.types';
import { toast } from 'sonner';

interface SalaryPaymentDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: SalaryReportItem | null;
  period: string; // YYYY-MM
  onRecordMorePayment: (emp: SalaryReportItem) => void;
  onGenerateSlip: (emp: SalaryReportItem) => void;
  onPaymentReversed: () => void;
  canManagePayments?: boolean;
}

export const SalaryPaymentDetailsModal: React.FC<SalaryPaymentDetailsModalProps> = ({
  isOpen,
  onClose,
  employee,
  period,
  onRecordMorePayment,
  onGenerateSlip,
  onPaymentReversed,
  canManagePayments = true,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [deletingId, setDeletingId] = useState<string | null>(null);

  if (!isOpen || !employee) return null;

  const netPayable = employee.salary.netPayable || 0;
  const totalPaid = employee.salary.totalPaid || 0;
  const remainingBalance = employee.salary.remainingBalance !== undefined
    ? employee.salary.remainingBalance
    : Math.max(0, Number((netPayable - totalPaid).toFixed(2)));
  const status = employee.salary.paymentStatus || (totalPaid >= netPayable - 0.01 && totalPaid > 0 ? 'PAID' : totalPaid > 0 ? 'PARTIALLY PAID' : 'UNPAID');

  const payments = employee.salary.payments || [];

  const handleDeletePayment = async (paymentId: string) => {
    if (!window.confirm('Are you sure you want to reverse/delete this salary payment? This will restore the outstanding balance.')) {
      return;
    }

    try {
      setDeletingId(paymentId);
      await PayrollService.deleteSalaryPayment(paymentId);
      toast.success('Salary payment reversed successfully');
      onPaymentReversed();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to reverse payment');
    } finally {
      setDeletingId(null);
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
        className={`relative border rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden ${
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
                : 'bg-blue-500/10 border-blue-500/20 text-blue-400'
            }`}>
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`font-bold text-base ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Salary Payment Details</h3>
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

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Employee Info Header */}
          <div className={`p-4 border rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/70 border-slate-800'
          }`}>
            <div className="flex items-center gap-3">
              <div className={`w-12 h-12 rounded-full border overflow-hidden flex items-center justify-center font-bold text-xs shrink-0 ${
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
                <h4 className={`font-bold text-base ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{employee.name}</h4>
                <div className={`flex items-center gap-2 text-xs mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                  <span className={`font-mono font-semibold ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>{employee.employeeCode}</span>
                  <span>•</span>
                  <span>{ROLE_DISPLAY_NAMES[employee.role] || employee.role}</span>
                </div>
              </div>
            </div>

            {/* Status Badge */}
            <div className="sm:text-right">
              <span className={`text-[10px] uppercase font-semibold block mb-1 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                Payment Status
              </span>
              {status === 'PAID' ? (
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                  isLight
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                }`}>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  PAID
                </span>
              ) : status === 'PARTIALLY PAID' ? (
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                  isLight
                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                    : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                }`}>
                  <Clock className="w-3.5 h-3.5" />
                  PARTIALLY PAID
                </span>
              ) : (
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                  isLight
                    ? 'bg-rose-50 text-rose-800 border-rose-300'
                    : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                }`}>
                  <AlertCircle className="w-3.5 h-3.5" />
                  UNPAID
                </span>
              )}
            </div>
          </div>

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-3 gap-3">
            <div className={`p-3 border rounded-2xl text-center ${
              isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950/50 border-slate-800'
            }`}>
              <span className={`text-[11px] block ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Net Payable</span>
              <span className={`text-base font-bold font-mono mt-0.5 block ${isLight ? 'text-[#49372B]' : 'text-blue-400'}`}>
                ₹{netPayable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className={`p-3 border rounded-2xl text-center ${
              isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950/50 border-slate-800'
            }`}>
              <span className={`text-[11px] block ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Total Paid</span>
              <span className={`text-base font-bold font-mono mt-0.5 block ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                ₹{totalPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className={`p-3 border rounded-2xl text-center ${
              isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950/50 border-slate-800'
            }`}>
              <span className={`text-[11px] block ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Remaining Due</span>
              <span
                className={`text-base font-bold font-mono mt-0.5 block ${
                  remainingBalance > 0
                    ? isLight
                      ? 'text-amber-900'
                      : 'text-amber-400'
                    : isLight
                    ? 'text-emerald-700'
                    : 'text-emerald-400'
                }`}
              >
                ₹{remainingBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          {/* Payment Transactions Table */}
          <div>
            <div className="flex items-center justify-between mb-2 px-1">
              <h5 className={`font-bold text-xs uppercase tracking-wider ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                Payment Transactions ({payments.length})
              </h5>
              {remainingBalance > 0 && canManagePayments && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRecordMorePayment(employee);
                  }}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    isLight
                      ? 'text-[#49372B] hover:text-[#30251F]'
                      : 'text-emerald-400 hover:text-emerald-300'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Record Additional Payment</span>
                </button>
              )}
            </div>

            {payments.length === 0 ? (
              <div className={`py-8 px-4 border rounded-2xl text-center ${
                isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950/40 border-slate-800'
              }`}>
                <Clock className={`w-8 h-8 mx-auto mb-2 ${isLight ? 'text-[#92714F]' : 'text-slate-600'}`} />
                <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>No payment records found for this period.</p>
                <p className={`text-[11px] mt-0.5 ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                  Click &quot;Record Payment&quot; below to record the first transaction.
                </p>
              </div>
            ) : (
              <div className={`border rounded-2xl overflow-hidden ${
                isLight ? 'bg-white border-[#E6E0D8]' : 'border-slate-800 bg-slate-950/40'
              }`}>
                <table className={`w-full text-left text-xs ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                  <thead className={`text-[10px] uppercase tracking-wider border-b ${
                    isLight
                      ? 'bg-[#FAF8F5] text-[#92714F] border-[#E6E0D8]'
                      : 'bg-slate-950/80 text-slate-400 border-slate-800'
                  }`}>
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Date</th>
                      <th className="py-2.5 px-3 font-semibold">Method</th>
                      <th className="py-2.5 px-3 font-semibold">Reference / Cheque</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Amount (₹)</th>
                      <th className="py-2.5 px-3 font-semibold">Recorded By</th>
                      {canManagePayments && <th className="py-2.5 px-3 text-center font-semibold">Action</th>}
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'}`}>
                    {payments.map((p) => (
                      <tr key={p._id} className={isLight ? 'hover:bg-[#FAF8F5]/80' : 'hover:bg-slate-800/20'}>
                        <td className={`py-2.5 px-3 font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{p.paymentDate}</td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                            isLight
                              ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B]'
                              : 'bg-slate-800 border-slate-700 text-slate-300'
                          }`}>
                            {p.paymentMethod}
                          </span>
                        </td>
                        <td className={`py-2.5 px-3 font-mono text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                          {p.transactionReference || p.chequeNumber || '—'}
                          {p.notes && <div className={`text-[10px] italic mt-0.5 ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>{p.notes}</div>}
                        </td>
                        <td className={`py-2.5 px-3 text-right font-mono font-bold ${
                          isLight ? 'text-emerald-700' : 'text-emerald-400'
                        }`}>
                          ₹{p.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className={`py-2.5 px-3 text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                          {p.recordedByName || 'Supervisor'}
                        </td>
                        {canManagePayments && (
                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeletePayment(p._id)}
                              disabled={deletingId === p._id}
                              title="Reverse/Delete this payment"
                              className={`p-1 rounded transition-colors disabled:opacity-50 ${
                                isLight
                                  ? 'text-[#8A786E] hover:text-rose-700 hover:bg-rose-50'
                                  : 'text-slate-500 hover:text-rose-400 hover:bg-rose-500/10'
                              }`}
                            >
                              {deletingId === p._id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className={`px-6 py-4 border-t flex flex-wrap items-center justify-between gap-3 ${
          isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/80 border-slate-800'
        }`}>
          <button
            type="button"
            onClick={() => {
              onGenerateSlip(employee);
            }}
            className={`px-4 py-2 text-xs font-semibold rounded-xl flex items-center gap-2 transition-colors border ${
              isLight
                ? 'bg-white hover:bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
          >
            <Download className={`w-4 h-4 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
            <span>Generate Salary Slip (PDF)</span>
          </button>

          <div className="flex items-center gap-2">
            {remainingBalance > 0 && canManagePayments && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRecordMorePayment(employee);
                }}
                className={`px-4 py-2 text-xs font-semibold rounded-xl text-white transition-colors shadow-sm ${
                  isLight
                    ? 'bg-[#49372B] hover:bg-[#30251F]'
                    : 'bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-600/20'
                }`}
              >
                Record Payment
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 text-xs font-semibold rounded-xl transition-colors border ${
                isLight
                  ? 'bg-white hover:bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
              }`}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
