import React, { useState, useEffect, useMemo } from 'react';
import {
  Receipt,
  Calendar,
  Download,
  FileSpreadsheet,
  Loader2,
  Eye,
  X,
  Users,
  Edit3,
  RotateCcw,
  Save,
  CheckCircle2,
  Clock,
  AlertCircle,
  Layers,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { PayrollService } from '../services/payroll.service';
import type { SalaryReportResponse, SalaryReportItem } from '../types/payroll.types';
import {
  EmployeeRole,
  ROLE_DISPLAY_NAMES,
  SALARY_TYPE_DISPLAY_NAMES,
} from '../types/payroll.types';
import {
  exportSalaryReportPDF,
  exportSalaryReportExcel,
  exportIndividualSalarySlipPDF,
  exportIndividualSalarySlipExcel,
} from '../utils/payroll-export';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { EmployeePhotoPreviewModal, type PreviewEmployeeInfo } from '../components/EmployeePhotoPreviewModal';
import { RecordSalaryPaymentModal } from '../components/RecordSalaryPaymentModal';
import { SalaryPaymentDetailsModal } from '../components/SalaryPaymentDetailsModal';
import { CombinedSalaryPaymentModal } from '../components/CombinedSalaryPaymentModal';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';

export const SalaryReportPage: React.FC = () => {
  const { user } = useAuth();
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const currentPeriod = new Date().toISOString().slice(0, 7); // YYYY-MM
  const [viewMode, setViewMode] = useState<ViewMode>('table');

  const [period, setPeriod] = useState<string>(currentPeriod);
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [report, setReport] = useState<SalaryReportResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Photo preview modal
  const [previewEmployee, setPreviewEmployee] = useState<PreviewEmployeeInfo | null>(null);

  // Salary Payment modals
  const [paymentModalEmployee, setPaymentModalEmployee] = useState<SalaryReportItem | null>(null);
  const [paymentDetailsModalEmployee, setPaymentDetailsModalEmployee] = useState<SalaryReportItem | null>(null);
  const [combinedPaymentOpen, setCombinedPaymentOpen] = useState(false);

  // Breakdown modal
  const [selectedItem, setSelectedItem] = useState<SalaryReportItem | null>(null);
  const [includePhotoInSlip, setIncludePhotoInSlip] = useState<boolean>(false);

  // Gross Earned Override Modal
  const [overrideModalItem, setOverrideModalItem] = useState<SalaryReportItem | null>(null);
  const [overrideValue, setOverrideValue] = useState<string>('');
  const [overrideNotes, setOverrideNotes] = useState<string>('');
  const [savingOverride, setSavingOverride] = useState<boolean>(false);

  const canEditGross =
    user?.role === 'SUPER_ADMIN' || user?.role === 'FACTORY_ADMIN' || user?.role === 'MANAGER';

  const loadReport = async () => {
    try {
      setLoading(true);
      const res = await PayrollService.getSalaryReport({
        period,
        role: roleFilter ? (roleFilter as EmployeeRole) : undefined,
      });
      setReport(res);

      // If breakdown modal is open, refresh selectedItem
      if (selectedItem) {
        const updated = res.employees.find((e) => e.employeeId === selectedItem.employeeId);
        if (updated) setSelectedItem(updated);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load salary report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [period, roleFilter]);

  // Client search filter
  const filteredEmployees = useMemo(() => {
    if (!report) return [];
    if (!search.trim()) return report.employees;
    const q = search.toLowerCase();
    return report.employees.filter(
      (e) => e.name.toLowerCase().includes(q) || e.employeeCode.toLowerCase().includes(q),
    );
  }, [report, search]);

  const handleExportPDF = async () => {
    if (!report) return;
    try {
      await exportSalaryReportPDF(report, user?.factoryName || 'Textile Production Unit', {
        factoryLogo: user?.factoryLogo || '/pwa-192x192.png',
      });
      toast.success(`Downloaded Salary Statement PDF for ${period}`);
    } catch {
      toast.error('Failed to export salary statement PDF');
    }
  };

  const handleExportExcel = () => {
    if (!report) return;
    exportSalaryReportExcel(report, user?.factoryName || 'Textile Production Unit');
    toast.success(`Downloaded Salary Statement Excel for ${period}`);
  };

  // Open Gross Override Modal
  const handleOpenOverride = (emp: SalaryReportItem) => {
    setOverrideModalItem(emp);
    const initialAmt = emp.salary.isGrossOverridden
      ? emp.salary.grossSalary.toFixed(2)
      : emp.salary.calculatedGrossSalary.toFixed(2);
    setOverrideValue(initialAmt);
    setOverrideNotes(emp.salary.overrideNotes || '');
  };

  // Save Gross Override
  const handleSaveOverride = async () => {
    if (!overrideModalItem) return;
    const num = parseFloat(overrideValue);
    if (isNaN(num) || !Number.isFinite(num) || num < 0) {
      toast.error('Please enter a valid, finite, and non-negative gross amount (>= 0)');
      return;
    }

    try {
      setSavingOverride(true);
      await PayrollService.setSalaryGrossOverride({
        employeeId: overrideModalItem.employeeId,
        period,
        grossEarned: Number(num.toFixed(2)),
        notes: overrideNotes.trim() || undefined,
      });
      toast.success(
        `Gross Earned updated to ₹${num.toFixed(2)} for ${overrideModalItem.name}`,
      );
      setOverrideModalItem(null);
      await loadReport();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save gross earned override');
    } finally {
      setSavingOverride(false);
    }
  };

  // Reset Gross Override
  const handleResetOverride = async (employeeId: string, employeeName: string) => {
    if (
      !confirm(
        `Are you sure you want to reset Gross Earned to the automatically calculated value for ${employeeName}?`,
      )
    ) {
      return;
    }

    try {
      setSavingOverride(true);
      await PayrollService.resetSalaryGrossOverride({
        employeeId,
        period,
      });
      toast.success(`Gross Earned reset to auto-calculated value for ${employeeName}`);
      if (overrideModalItem?.employeeId === employeeId) {
        setOverrideModalItem(null);
      }
      await loadReport();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to reset gross earned');
    } finally {
      setSavingOverride(false);
    }
  };

  // Export Individual Salary Slip
  const handleExportIndividualSlipPDF = async (targetItem?: SalaryReportItem) => {
    const item = targetItem || selectedItem;
    if (!item) return;
    try {
      await exportIndividualSalarySlipPDF(
        item,
        period,
        user?.factoryName || 'Textile Production Unit',
        {
          includePhoto: includePhotoInSlip,
          factoryLogo: user?.factoryLogo || '/pwa-192x192.png',
        },
      );
      toast.success(`Downloaded Salary Slip PDF for ${item.name}`);
    } catch {
      toast.error('Failed to export salary slip PDF');
    }
  };

  const handleExportIndividualSlipExcel = () => {
    if (!selectedItem) return;
    exportIndividualSalarySlipExcel(
      selectedItem,
      period,
      user?.factoryName || 'Textile Production Unit',
    );
    toast.success(`Downloaded Salary Slip Excel for ${selectedItem.name}`);
  };

  return (
    <div className="space-y-6">
      {/* Title & Export Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
            <Receipt className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
            <span>Monthly Salary Statement & Payroll</span>
          </h2>
          <p className={`text-xs sm:text-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Automatic calculation of gross earnings, authorized manual overrides, advance deductions, and net payable salaries.
          </p>
        </div>

        {report && (
          <div className="flex flex-wrap items-center gap-2.5">
            {canEditGross && report.employees.length > 0 && (
              <button
                type="button"
                onClick={() => setCombinedPaymentOpen(true)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors shadow-sm ${
                  isLight
                    ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                <Layers className="w-4 h-4" />
                <span>Pay Combined Months</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportPDF}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors shadow-sm border ${
                isLight
                  ? 'bg-white border-[#D8CEC3] text-[#49372B] hover:bg-[#FAF8F5]'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
            >
              <Download className={`w-4 h-4 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
              <span>Export PDF</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors shadow-sm border ${
                isLight
                  ? 'bg-white border-[#D8CEC3] text-[#49372B] hover:bg-[#FAF8F5]'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
            >
              <FileSpreadsheet className={`w-4 h-4 ${isLight ? 'text-[#92714F]' : 'text-teal-400'}`} />
              <span>Export Excel</span>
            </button>
          </div>
        )}
      </div>

      {/* Filter and Period Selection Bar */}
      <div className={`border rounded-2xl p-4 shadow-sm flex flex-wrap items-center gap-3 ${
        isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
      }`}>
        <div className={`flex items-center gap-2 border rounded-xl px-3 py-2 text-xs ${
          isLight ? 'bg-[#FAF8F5] border-[#D8CEC3]' : 'bg-slate-950 border-slate-700/80'
        }`}>
          <Calendar className={`w-3.5 h-3.5 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
          <span className={isLight ? 'text-[#6B5B52] font-medium' : 'text-slate-400'}>Salary Month:</span>
          <input
            type="month"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className={`bg-transparent focus:outline-none cursor-pointer ${
              isLight ? 'text-[#30251F] font-semibold' : 'text-slate-200'
            }`}
          />
        </div>

        <div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className={`border rounded-xl px-3 py-2 text-xs focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] font-medium focus:border-[#49372B]'
                : 'bg-slate-950 border-slate-700/80 text-slate-200 focus:border-emerald-500'
            }`}
          >
            <option value="">All Roles</option>
            {Object.entries(ROLE_DISPLAY_NAMES).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 min-w-[200px]">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee by name or ID..."
            className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] placeholder:text-[#92714F] focus:border-[#49372B]'
                : 'bg-slate-950 border-slate-700/80 text-slate-200 focus:border-emerald-500 placeholder-slate-500'
            }`}
          />
        </div>

        <ViewModeToggle mode={viewMode} onChange={setViewMode} className="shrink-0" />
      </div>

      {/* Summary KPI Cards */}
      {report && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className={`border rounded-xl p-3 ${
            isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
          }`}>
            <p className={`text-[11px] uppercase tracking-wider font-semibold ${
              isLight ? 'text-[#92714F]' : 'text-slate-400'
            }`}>
              Employees
            </p>
            <p className={`text-xl font-bold mt-1 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
              {report.summary.totalEmployees}
            </p>
          </div>
          <div className={`border rounded-xl p-3 ${
            isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
          }`}>
            <p className={`text-[11px] uppercase tracking-wider font-semibold ${
              isLight ? 'text-[#92714F]' : 'text-blue-400'
            }`}>
              Total Gross
            </p>
            <p className={`text-xl font-bold mt-1 ${isLight ? 'text-[#49372B]' : 'text-blue-400'}`}>
              ₹{report.summary.totalGross.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
          </div>
          <div className={`border rounded-xl p-3 ${
            isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
          }`}>
            <p className={`text-[11px] uppercase tracking-wider font-semibold ${
              isLight ? 'text-amber-900' : 'text-amber-400'
            }`}>
              Upad in Month
            </p>
            <p className={`text-xl font-bold mt-1 ${isLight ? 'text-amber-800' : 'text-amber-400'}`}>
              ₹{report.summary.totalUpadPaidInPeriod.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
          </div>
          <div className={`border rounded-xl p-3 ${
            isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
          }`}>
            <p className={`text-[11px] uppercase tracking-wider font-semibold ${
              isLight ? 'text-rose-800' : 'text-rose-400'
            }`}>
              Adv. Deductions
            </p>
            <p className={`text-xl font-bold mt-1 ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
              -₹{report.summary.totalDeductions.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
          </div>
          <div className={`border rounded-xl p-3 col-span-2 sm:col-span-1 shadow-sm ${
            isLight
              ? 'bg-[#FAF8F5] border-[#D8CEC3]'
              : 'bg-emerald-950/20 border-emerald-800/40'
          }`}>
            <p className={`text-[11px] uppercase tracking-wider font-semibold ${
              isLight ? 'text-emerald-800' : 'text-emerald-400'
            }`}>
              Total Net Payable
            </p>
            <p className={`text-xl font-bold mt-1 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
              ₹{report.summary.totalNet.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
          </div>
        </div>
      )}

      {/* Salary Table */}
      {loading ? (
        <div className={`flex flex-col items-center justify-center py-20 border rounded-2xl ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/50 border-slate-800'
        }`}>
          <Loader2 className={`w-8 h-8 animate-spin mb-3 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
          <p className={`text-sm ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Computing monthly payroll statement...</p>
        </div>
      ) : filteredEmployees.length === 0 ? (
        <div className={`flex flex-col items-center justify-center py-16 border rounded-2xl text-center px-4 ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/50 border-slate-800'
        }`}>
          <Users className={`w-12 h-12 mb-3 ${isLight ? 'text-[#92714F]' : 'text-slate-600'}`} />
          <h3 className={`text-base font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>No salary records for this period</h3>
          <p className={`text-xs max-w-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
            Ensure employees were active and attendance was recorded for {period}.
          </p>
        </div>
      ) : viewMode === 'card' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredEmployees.map((emp) => {
            const isKarigar = emp.role === EmployeeRole.KARIGAR;
            return (
              <div
                key={emp.employeeId}
                className={`border rounded-2xl p-4 space-y-3 shadow-sm ${
                  isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewEmployee({
                          name: emp.name,
                          employeeCode: emp.employeeCode,
                          role: emp.role,
                          photoUrl: emp.photoUrl || emp.photo,
                        })
                      }
                      className={`w-9 h-9 rounded-full border overflow-hidden flex items-center justify-center font-bold text-xs shrink-0 cursor-pointer ${
                        isLight ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B]' : 'bg-slate-800 border-slate-700 text-emerald-400'
                      }`}
                    >
                      {emp.photoUrl || emp.photo ? (
                        <img src={emp.photoUrl || emp.photo} alt={emp.name} className="w-full h-full object-cover" />
                      ) : (
                        emp.name.slice(0, 1).toUpperCase()
                      )}
                    </button>
                    <div>
                      <div className={`font-semibold text-sm ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{emp.name}</div>
                      <div className={`font-mono text-[11px] ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>
                        {emp.employeeCode} · {ROLE_DISPLAY_NAMES[emp.role] || emp.role}
                      </div>
                    </div>
                  </div>

                  {emp.salary.paymentStatus === 'PAID' ? (
                    <button
                      type="button"
                      onClick={() => setPaymentDetailsModalEmployee(emp)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                        isLight ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" /> PAID
                    </button>
                  ) : emp.salary.paymentStatus === 'PARTIALLY PAID' ? (
                    <button
                      type="button"
                      onClick={() => setPaymentDetailsModalEmployee(emp)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                        isLight ? 'bg-amber-50 text-amber-900 border-amber-300' : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                      }`}
                    >
                      <Clock className="w-3 h-3" /> PARTIAL
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPaymentModalEmployee(emp)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                        isLight ? 'bg-rose-50 text-rose-800 border-rose-300' : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                      }`}
                    >
                      <AlertCircle className="w-3 h-3" /> UNPAID
                    </button>
                  )}
                </div>

                <div className={`grid grid-cols-2 gap-2.5 pt-2 border-t text-xs ${
                  isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                }`}>
                  <div>
                    <span className={`block text-[10px] uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Present / Looms</span>
                    <span className="font-mono font-semibold">
                      {emp.attendance.totalPresentEquivalent.toFixed(1)}d
                      {isKarigar && emp.attendance.totalMachineCount !== undefined ? ` · ${emp.attendance.totalMachineCount} looms` : ''}
                    </span>
                  </div>
                  <div>
                    <span className={`block text-[10px] uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Gross Earned</span>
                    <span className="font-mono font-bold">₹{emp.salary.grossSalary.toFixed(2)}</span>
                  </div>
                  <div>
                    <span className={`block text-[10px] uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Adv. Deduction</span>
                    <span className={`font-mono font-semibold ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
                      -₹{emp.salary.advanceDeduction.toFixed(2)}
                    </span>
                  </div>
                  <div>
                    <span className={`block text-[10px] uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Net Payable</span>
                    <span className={`font-mono font-bold text-sm ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                      ₹{emp.salary.netPayable.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className={`pt-2 border-t flex items-center justify-between gap-2 ${
                  isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                }`}>
                  {canEditGross ? (
                    <button
                      type="button"
                      onClick={() => handleOpenOverride(emp)}
                      className={`text-xs inline-flex items-center gap-1 font-semibold cursor-pointer ${
                        isLight ? 'text-[#49372B] hover:text-[#30251F]' : 'text-emerald-400 hover:text-emerald-300'
                      }`}
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit Gross
                    </button>
                  ) : <span />}

                  <button
                    type="button"
                    onClick={() => setSelectedItem(emp)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                      isLight
                        ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" /> View Slip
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
                  <th className="py-3 px-4 font-semibold">Employee</th>
                  <th className="py-3 px-4 font-semibold">Role & Scheme</th>
                  <th className="py-3 px-4 font-semibold text-center">Present (Days)</th>
                  <th className="py-3 px-4 font-semibold text-center">Karigar Looms</th>
                  <th className="py-3 px-4 font-semibold text-right">Gross Earned</th>
                  <th className="py-3 px-4 font-semibold text-right">Upad in Month</th>
                  <th className="py-3 px-4 font-semibold text-right">Adv. Deduction</th>
                  <th className="py-3 px-4 font-semibold text-right">Net Payable</th>
                  <th className="py-3 px-4 font-semibold text-center">Payment Status</th>
                  <th className="py-3 px-4 font-semibold text-center">Breakdown</th>
                </tr>
              </thead>
              <tbody className={`divide-y text-xs ${
                isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'
              }`}>
                {filteredEmployees.map((emp) => {
                  const isKarigar = emp.role === EmployeeRole.KARIGAR;

                  return (
                    <tr
                      key={emp.employeeId}
                      className={`transition-colors ${
                        isLight ? 'hover:bg-[#FAF8F5]/80' : 'hover:bg-slate-800/30'
                      }`}
                    >
                      {/* Name & ID */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewEmployee({
                                name: emp.name,
                                employeeCode: emp.employeeCode,
                                role: emp.role,
                                photoUrl: emp.photoUrl || emp.photo,
                              });
                            }}
                            className={`w-8 h-8 rounded-full border overflow-hidden flex items-center justify-center font-bold text-xs shrink-0 transition-all cursor-pointer ${
                              isLight
                                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B] hover:ring-2 hover:ring-[#B08D62]/40'
                                : 'bg-slate-800 border-slate-700 text-emerald-400 hover:ring-2 hover:ring-emerald-400/80'
                            }`}
                            aria-label={`Preview photo of ${emp.name}`}
                            title="Click to view photo preview"
                          >
                            {emp.photoUrl || emp.photo ? (
                              <img
                                src={emp.photoUrl || emp.photo}
                                alt={emp.name}
                                onError={(e) => {
                                  (e.currentTarget as HTMLElement).style.display = 'none';
                                }}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              emp.name.slice(0, 1).toUpperCase()
                            )}
                          </button>
                          <div>
                            <div className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{emp.name}</div>
                            <div className={`font-mono text-[11px] font-medium ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>
                              {emp.employeeCode}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Role & Scheme */}
                      <td className={`py-3 px-4 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                        <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                          {ROLE_DISPLAY_NAMES[emp.role] || emp.role}
                        </span>
                        <div className={`text-[11px] ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                          {isKarigar
                            ? `₹${emp.salaryConfig.perMachineRate || 0}/loom`
                            : `₹${emp.salaryConfig.dailyRate || 0}/day`}
                        </div>
                      </td>

                      {/* Present Days */}
                      <td className="py-3 px-4 text-center">
                        <span className={`font-bold font-mono text-sm ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                          {emp.attendance.totalPresentEquivalent.toFixed(1)}
                        </span>
                        <div className={`text-[10px] ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                          {emp.attendance.dayPresent + emp.attendance.nightPresent} full,{' '}
                          {emp.attendance.dayHalf + emp.attendance.nightHalf} half
                        </div>
                      </td>

                      {/* Karigar Looms */}
                      <td className="py-3 px-4 text-center font-mono">
                        {emp.attendance.totalMachineCount !== undefined ? (
                          <span className={`font-bold text-sm ${isLight ? 'text-[#49372B]' : 'text-cyan-400'}`}>
                            {emp.attendance.totalMachineCount}
                          </span>
                        ) : (
                          <span className={isLight ? 'text-[#8A786E]' : 'text-slate-600'}>—</span>
                        )}
                      </td>

                      {/* Gross Earned (Editable / Overridden) */}
                      <td className="py-3 px-4 text-right">
                        {emp.salary.isGrossOverridden ? (
                          <div className="flex flex-col items-end">
                            <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${
                              isLight
                                ? 'bg-amber-50 text-amber-900 border-amber-300'
                                : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                            }`}>
                              Overridden
                            </span>
                            <span className={`font-mono font-bold text-sm mt-0.5 ${
                              isLight ? 'text-amber-900' : 'text-amber-400'
                            }`}>
                              ₹{emp.salary.grossSalary.toFixed(2)}
                            </span>
                            <span className={`text-[10px] font-mono ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                              Auto: ₹{emp.salary.calculatedGrossSalary.toFixed(2)}
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-end">
                            <span className={`font-mono font-bold text-sm ${
                              isLight ? 'text-[#49372B]' : 'text-blue-400'
                            }`}>
                              ₹{emp.salary.grossSalary.toFixed(2)}
                            </span>
                            <span className={`text-[10px] ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Calculated</span>
                          </div>
                        )}

                        {canEditGross && (
                          <div className="flex items-center justify-end gap-2 mt-1">
                            <button
                              type="button"
                              onClick={() => handleOpenOverride(emp)}
                              className={`text-[11px] inline-flex items-center gap-1 transition-colors font-semibold ${
                                isLight
                                  ? 'text-[#49372B] hover:text-[#30251F]'
                                  : 'text-emerald-400 hover:text-emerald-300'
                              }`}
                              title="Edit Gross Earned"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            {emp.salary.isGrossOverridden && (
                              <button
                                type="button"
                                onClick={() => handleResetOverride(emp.employeeId, emp.name)}
                                className={`text-[11px] inline-flex items-center gap-1 transition-colors font-medium ${
                                  isLight
                                    ? 'text-rose-700 hover:text-rose-900'
                                    : 'text-slate-400 hover:text-rose-400'
                                }`}
                                title="Reset to auto-calculated gross"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Reset</span>
                              </button>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Upad in Month */}
                      <td className={`py-3 px-4 text-right font-mono font-semibold ${
                        isLight ? 'text-amber-900' : 'text-amber-400'
                      }`}>
                        ₹{emp.salary.upadPaidInPeriod.toFixed(2)}
                      </td>

                      {/* Advance Deduction */}
                      <td className={`py-3 px-4 text-right font-mono font-bold ${
                        isLight ? 'text-rose-700' : 'text-rose-400'
                      }`}>
                        {emp.salary.advanceDeduction > 0
                          ? `-₹${emp.salary.advanceDeduction.toFixed(2)}`
                          : '₹0.00'}
                      </td>

                      {/* Net Payable */}
                      <td className={`py-3 px-4 text-right font-mono font-bold text-sm ${
                        isLight
                          ? 'bg-[#FAF8F5] text-emerald-800'
                          : 'bg-emerald-950/10 text-emerald-400'
                      }`}>
                        ₹{emp.salary.netPayable.toFixed(2)}
                      </td>

                      {/* Payment Status */}
                      <td className="py-3 px-4 text-center">
                        {emp.salary.paymentStatus === 'PAID' ? (
                          <button
                            type="button"
                            onClick={() => setPaymentDetailsModalEmployee(emp)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer shadow-sm ${
                              isLight
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                            }`}
                            title="Status: PAID. Click to view payment history"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>PAID</span>
                          </button>
                        ) : emp.salary.paymentStatus === 'PARTIALLY PAID' ? (
                          <button
                            type="button"
                            onClick={() => setPaymentDetailsModalEmployee(emp)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer shadow-sm ${
                              isLight
                                ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                                : 'bg-amber-500/10 text-amber-400 border-amber-500/30 hover:bg-amber-500/20'
                            }`}
                            title={`Status: PARTIALLY PAID (Paid: ₹${(emp.salary.totalPaid || 0).toFixed(2)} / Due: ₹${(emp.salary.remainingBalance || 0).toFixed(2)}). Click to view or record payment.`}
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>PARTIAL</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPaymentModalEmployee(emp)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer shadow-sm ${
                              isLight
                                ? 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                                : 'bg-rose-500/10 text-rose-400 border-rose-500/30 hover:bg-rose-500/20'
                            }`}
                            title="Status: UNPAID. Click to record salary payment"
                          >
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>UNPAID</span>
                          </button>
                        )}
                      </td>

                      {/* Breakdown Action */}
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedItem(emp)}
                          className={`p-1.5 rounded-lg border transition-colors ${
                            isLight
                              ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border-transparent'
                          }`}
                          title="View Calculation Breakdown & Salary Slip"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── EDIT GROSS EARNED MODAL ─────────────────────────────────────────── */}
      {overrideModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className={`border rounded-2xl w-full max-w-md p-6 shadow-2xl relative space-y-4 ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
          }`}>
            <div className={`flex items-center justify-between pb-3 border-b ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}>
              <div>
                <h3 className={`font-bold text-base ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Edit Gross Earned</h3>
                <p className={`text-xs font-mono font-medium ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>
                  {overrideModalItem.name} ({overrideModalItem.employeeCode}) • Period {period}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOverrideModalItem(null)}
                className={`p-1 ${isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Calculations info */}
            <div className={`p-3 border rounded-xl space-y-2 text-xs ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/80 border-slate-800'
            }`}>
              <div className="flex justify-between items-center">
                <span className={isLight ? 'text-[#6B5B52]' : 'text-slate-300'}>Default Auto-Calculated Gross:</span>
                <span className={`font-mono font-bold ${isLight ? 'text-[#49372B]' : 'text-blue-400'}`}>
                  ₹{overrideModalItem.salary.calculatedGrossSalary.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className={isLight ? 'text-[#6B5B52]' : 'text-slate-300'}>Allocated Advance Deduction:</span>
                <span className={`font-mono font-bold ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
                  -₹{overrideModalItem.salary.advanceDeduction.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Input field */}
            <div>
              <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                Custom Gross Earned Amount (₹ INR) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className={`absolute left-3 top-2.5 font-semibold text-sm ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                  ₹
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={overrideValue}
                  onChange={(e) => setOverrideValue(e.target.value)}
                  placeholder="0.00"
                  className={`w-full border rounded-xl pl-8 pr-3 py-2 text-sm font-mono font-bold focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                      : 'bg-slate-950 border-slate-700 text-white focus:border-emerald-500'
                  }`}
                  autoFocus
                />
              </div>
              <p className={`text-[11px] mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
                Enter a non-negative numeric amount with up to 2 decimal places.
              </p>
            </div>

            {/* Notes / Reason */}
            <div>
              <label className={`block text-xs font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                Override Reason / Notes (Optional)
              </label>
              <input
                type="text"
                value={overrideNotes}
                onChange={(e) => setOverrideNotes(e.target.value)}
                placeholder="e.g. Overtime incentive, manual rate correction"
                className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none ${
                  isLight
                    ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] placeholder:text-[#92714F] focus:border-[#49372B]'
                    : 'bg-slate-950 border-slate-700 text-white focus:border-emerald-500 placeholder-slate-500'
                }`}
              />
            </div>

            {/* Live Net Preview */}
            <div className={`p-3 border rounded-xl text-xs space-y-1 ${
              isLight
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-emerald-950/20 border-emerald-800/40'
            }`}>
              <span className={`font-semibold block uppercase tracking-wider text-[10px] ${
                isLight ? 'text-emerald-800' : 'text-emerald-400'
              }`}>
                Preview Net Salary Payable
              </span>
              <div className="flex items-center justify-between">
                <span className={isLight ? 'text-emerald-900 font-medium' : 'text-slate-300'}>Net Payable = Gross - Advance:</span>
                <span className={`font-mono text-base font-bold ${isLight ? 'text-emerald-800' : 'text-emerald-400'}`}>
                  ₹
                  {Math.max(
                    0,
                    (parseFloat(overrideValue) || 0) - overrideModalItem.salary.advanceDeduction,
                  ).toFixed(2)}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className={`flex items-center justify-between pt-3 border-t ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}>
              {overrideModalItem.salary.isGrossOverridden ? (
                <button
                  type="button"
                  onClick={() =>
                    handleResetOverride(overrideModalItem.employeeId, overrideModalItem.name)
                  }
                  disabled={savingOverride}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors border ${
                    isLight
                      ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-300'
                      : 'bg-slate-800 hover:bg-rose-950 text-rose-400 hover:text-rose-300 border-rose-900/30'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset to Auto</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOverrideModalItem(null)}
                  disabled={savingOverride}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors border ${
                    isLight
                      ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveOverride}
                  disabled={savingOverride}
                  className={`px-4 py-2 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-sm ${
                    isLight
                      ? 'bg-[#49372B] hover:bg-[#30251F]'
                      : 'bg-emerald-600 hover:bg-emerald-500'
                  }`}
                >
                  {savingOverride ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Save Override</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── BREAKDOWN & SALARY SLIP MODAL ─────────────────────────────────────── */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className={`border rounded-2xl w-full max-w-lg p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
          }`}>
            <div className={`flex items-center justify-between pb-3 border-b ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}>
              <div className="flex items-center gap-3">
                {selectedItem.photoUrl || selectedItem.photo ? (
                  <img
                    src={selectedItem.photoUrl || selectedItem.photo}
                    alt={selectedItem.name}
                    onError={(e) => {
                      (e.currentTarget as HTMLElement).style.display = 'none';
                    }}
                    className={`w-10 h-10 rounded-full object-cover border shrink-0 ${
                      isLight ? 'border-[#D8CEC3]' : 'border-slate-700'
                    }`}
                  />
                ) : (
                  <div className={`w-10 h-10 rounded-full border font-bold flex items-center justify-center text-sm shrink-0 ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B]'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}>
                    {selectedItem.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div>
                  <h3 className={`font-bold text-base ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                    Salary Breakdown: {selectedItem.name}
                  </h3>
                  <p className={`text-xs font-mono font-medium ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>
                    {selectedItem.employeeCode} • Period {period}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className={`p-1 ${isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 mt-4 text-xs">
              {/* Role & Formula */}
              <div className={`p-3 border rounded-xl space-y-1 ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/70 border-slate-800'
              }`}>
                <span className={`font-semibold uppercase tracking-wider text-[10px] ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}>
                  Computation Formula
                </span>
                <p className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                  Role: {ROLE_DISPLAY_NAMES[selectedItem.role] || selectedItem.role} (
                  {SALARY_TYPE_DISPLAY_NAMES[selectedItem.salaryConfig.salaryType]})
                </p>
                <p className={`font-mono text-[11px] font-medium ${isLight ? 'text-[#49372B]' : 'text-indigo-300'}`}>
                  {selectedItem.role === EmployeeRole.KARIGAR
                    ? `Rate: ₹${selectedItem.salaryConfig.perMachineRate || 0} / machine • Full Day = MC × Rate • Half Day = 0.5 × MC × Rate`
                    : `Rate: ₹${selectedItem.salaryConfig.dailyRate || 0} / day • Full Day = Daily Rate • Half Day = 0.5 × Daily Rate`}
                </p>
              </div>

              {/* Attendance Counts */}
              <div className="grid grid-cols-3 gap-2">
                <div className={`p-2.5 border rounded-lg text-center ${
                  isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
                }`}>
                  <span className={`block text-[10px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Full Days (D/N)</span>
                  <span className={`font-bold text-sm ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                    {selectedItem.attendance.dayPresent + selectedItem.attendance.nightPresent}
                  </span>
                </div>
                <div className={`p-2.5 border rounded-lg text-center ${
                  isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
                }`}>
                  <span className={`block text-[10px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Half Days (DH/NH)</span>
                  <span className={`font-bold text-sm ${isLight ? 'text-amber-800' : 'text-amber-400'}`}>
                    {selectedItem.attendance.dayHalf + selectedItem.attendance.nightHalf}
                  </span>
                </div>
                <div className={`p-2.5 border rounded-lg text-center ${
                  isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
                }`}>
                  <span className={`block text-[10px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Absent Days</span>
                  <span className={`font-bold text-sm ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
                    {selectedItem.attendance.absent}
                  </span>
                </div>
              </div>

              {selectedItem.attendance.totalMachineCount !== undefined && (
                <div className={`p-3 border rounded-xl flex items-center justify-between ${
                  isLight ? 'bg-[#FAF8F5] border-[#D8CEC3]' : 'bg-cyan-950/20 border-cyan-800/40'
                }`}>
                  <span className={isLight ? 'text-[#30251F] font-medium' : 'text-cyan-300'}>Total Karigar Machines Operated:</span>
                  <span className={`font-bold font-mono text-sm ${isLight ? 'text-[#49372B]' : 'text-cyan-400'}`}>
                    {selectedItem.attendance.totalMachineCount} looms
                  </span>
                </div>
              )}

              {/* Financial Calculation */}
              <div className={`p-3.5 border rounded-xl space-y-2.5 ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'
              }`}>
                <div className="flex justify-between items-center">
                  <span className={isLight ? 'text-[#6B5B52]' : 'text-slate-300'}>Auto-Calculated Gross:</span>
                  <span className={`font-mono font-bold ${isLight ? 'text-[#49372B]' : 'text-blue-400'}`}>
                    ₹{selectedItem.salary.calculatedGrossSalary.toFixed(2)}
                  </span>
                </div>

                {selectedItem.salary.isGrossOverridden && (
                  <div className={`p-2 rounded border space-y-1 ${
                    isLight ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
                  }`}>
                    <div className="flex justify-between items-center font-bold">
                      <span>Manual Gross Override:</span>
                      <span className="font-mono text-sm">
                        ₹{selectedItem.salary.grossSalary.toFixed(2)}
                      </span>
                    </div>
                    <div className={`text-[10px] flex items-center justify-between ${isLight ? 'text-amber-800' : 'text-slate-400'}`}>
                      <span>Overridden by: {selectedItem.salary.grossEarnedOverrideBy || 'Admin'}</span>
                      {selectedItem.salary.grossEarnedOverrideAt && (
                        <span>
                          {formatDateDDMMYY(selectedItem.salary.grossEarnedOverrideAt)}
                        </span>
                      )}
                    </div>
                    {selectedItem.salary.overrideNotes && (
                      <p className={`text-[10px] italic ${isLight ? 'text-amber-800' : 'text-slate-400'}`}>
                        Reason: {selectedItem.salary.overrideNotes}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex justify-between items-center font-semibold">
                  <span className={isLight ? 'text-[#30251F]' : 'text-slate-300'}>Effective Gross Earned:</span>
                  <span className={`font-mono font-bold text-sm ${isLight ? 'text-[#49372B]' : 'text-blue-400'}`}>
                    ₹{selectedItem.salary.grossSalary.toFixed(2)}
                  </span>
                </div>

                <div className="space-y-1.5 pt-0.5">
                  <div className="flex justify-between items-center">
                    <span className={isLight ? 'text-[#6B5B52]' : 'text-slate-300'}>Allocated Advance Deduction:</span>
                    <span className={`font-mono font-bold text-sm ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
                      {selectedItem.salary.advanceDeduction > 0
                        ? `-₹${selectedItem.salary.advanceDeduction.toFixed(2)}`
                        : '₹0.00'}
                    </span>
                  </div>
                  {selectedItem.salary.advanceDeductions && selectedItem.salary.advanceDeductions.length > 0 && (
                    <div className={`pl-3 border-l-2 space-y-1 text-[11px] ${
                      isLight ? 'border-rose-300' : 'border-rose-500/30'
                    }`}>
                      {selectedItem.salary.advanceDeductions.map((adv) => {
                        const d = new Date(adv.advanceDate);
                        const dateStr = !isNaN(d.getTime())
                          ? formatDateDDMMYY(d)
                          : '';
                        return (
                          <div key={adv._id} className={`flex justify-between ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                            <span>
                              Advance on <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{dateStr}</span>
                              {adv.notes ? ` (${adv.notes})` : ''}
                            </span>
                            <span className={`font-mono font-bold ${isLight ? 'text-rose-700' : 'text-rose-300'}`}>-₹{adv.amount.toFixed(2)}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className={`border-t pt-2 flex justify-between items-center font-bold ${
                  isLight ? 'border-[#E6E0D8] text-[#30251F]' : 'border-slate-800 text-white'
                }`}>
                  <span>Net Payable Salary:</span>
                  <span className={`font-mono text-base ${isLight ? 'text-emerald-800' : 'text-emerald-400'}`}>
                    ₹{selectedItem.salary.netPayable.toFixed(2)}
                  </span>
                </div>

                {(() => {
                  const totalPaid = selectedItem.salary.totalPaid || 0;
                  const remainingDue =
                    selectedItem.salary.remainingBalance !== undefined
                      ? selectedItem.salary.remainingBalance
                      : Math.max(0, Number((selectedItem.salary.netPayable - totalPaid).toFixed(2)));
                  return (
                    <div className={`pt-2 border-t space-y-1.5 ${
                      isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                    }`}>
                      <div className="flex justify-between items-center text-xs">
                        <span className={isLight ? 'text-[#6B5B52]' : 'text-slate-400'}>Total Paid:</span>
                        <span className={`font-mono font-semibold ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                          ₹{totalPaid.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center font-bold">
                        <span className={isLight ? 'text-[#30251F]' : 'text-slate-200'}>Remaining Due:</span>
                        <span
                          className={`font-mono text-base ${
                            remainingDue > 0
                              ? isLight
                                ? 'text-rose-700'
                                : 'text-rose-400'
                              : isLight
                                ? 'text-emerald-700'
                                : 'text-emerald-400'
                          }`}
                        >
                          ₹{remainingDue.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Informational Note */}
              <div className={`p-2.5 border rounded-lg text-[11px] ${
                isLight ? 'bg-white border-[#E6E0D8] text-[#6B5B52]' : 'bg-slate-950/40 border-slate-800/60 text-slate-400'
              }`}>
                <span>Total Upad taken during month = </span>
                <span className={`font-mono font-bold ${isLight ? 'text-amber-900' : 'text-amber-400'}`}>
                  ₹{selectedItem.salary.upadPaidInPeriod.toFixed(2)}
                </span>
                . Only advances explicitly scheduled for period {period} are deducted from net pay.
              </div>

              {/* Individual Slip Export Options */}
              <div className={`p-3 border rounded-xl space-y-2 ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'
              }`}>
                <span className={`font-semibold uppercase tracking-wider text-[10px] block ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}>
                  Export Individual Salary Slip
                </span>

                <label className={`flex items-center gap-2 text-xs cursor-pointer select-none ${
                  isLight ? 'text-[#30251F]' : 'text-slate-300 hover:text-white'
                }`}>
                  <input
                    type="checkbox"
                    checked={includePhotoInSlip}
                    onChange={(e) => setIncludePhotoInSlip(e.target.checked)}
                    className={`w-4 h-4 rounded cursor-pointer ${
                      isLight ? 'accent-[#49372B]' : 'accent-emerald-500'
                    }`}
                  />
                  <span className="font-medium">Include employee photo in report?</span>
                </label>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleExportIndividualSlipPDF()}
                    className={`flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 text-white rounded-xl text-xs font-semibold transition-colors shadow-sm ${
                      isLight
                        ? 'bg-[#49372B] hover:bg-[#30251F]'
                        : 'bg-emerald-600 hover:bg-emerald-500'
                    }`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Slip (PDF)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportIndividualSlipExcel}
                    className={`inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors shadow-sm border ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#49372B] hover:bg-[#FAF8F5]'
                        : 'bg-slate-800 hover:bg-slate-700 text-teal-400 border-slate-700'
                    }`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Excel</span>
                  </button>
                </div>
              </div>
            </div>

            <div className={`flex items-center justify-between pt-4 mt-2 border-t ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}>
              {canEditGross && (
                <button
                  type="button"
                  onClick={() => {
                    handleOpenOverride(selectedItem);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors border ${
                    isLight
                      ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                      : 'bg-slate-800 hover:bg-slate-700 text-emerald-400 border-slate-700'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Gross Override</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className={`px-4 py-2 rounded-xl text-xs font-medium ml-auto border ${
                  isLight
                    ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                }`}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── EMPLOYEE PHOTO PREVIEW MODAL ────────────────────────────────────── */}
      <EmployeePhotoPreviewModal
        isOpen={Boolean(previewEmployee)}
        onClose={() => setPreviewEmployee(null)}
        employee={previewEmployee}
      />

      {/* ── RECORD SALARY PAYMENT MODAL ─────────────────────────────────────── */}
      <RecordSalaryPaymentModal
        isOpen={Boolean(paymentModalEmployee)}
        onClose={() => setPaymentModalEmployee(null)}
        employee={paymentModalEmployee}
        period={period}
        onPaymentSuccess={async () => {
          await loadReport();
        }}
        onGenerateSlip={(emp) => handleExportIndividualSlipPDF(emp)}
      />

      {/* ── SALARY PAYMENT DETAILS MODAL ────────────────────────────────────── */}
      <SalaryPaymentDetailsModal
        isOpen={Boolean(paymentDetailsModalEmployee)}
        onClose={() => setPaymentDetailsModalEmployee(null)}
        employee={paymentDetailsModalEmployee}
        period={period}
        onRecordMorePayment={(emp) => {
          setPaymentDetailsModalEmployee(null);
          setPaymentModalEmployee(emp);
        }}
        onGenerateSlip={(emp) => handleExportIndividualSlipPDF(emp)}
        onPaymentReversed={async () => {
          await loadReport();
          setPaymentDetailsModalEmployee(null);
        }}
        canManagePayments={canEditGross}
      />

      {/* ── COMBINED MONTHS SALARY PAYMENT MODAL ────────────────────────────── */}
      <CombinedSalaryPaymentModal
        isOpen={combinedPaymentOpen}
        onClose={() => setCombinedPaymentOpen(false)}
        employees={report?.employees || []}
        currentPeriod={period}
        onPaymentSuccess={async () => {
          await loadReport();
        }}
      />
    </div>
  );
};

