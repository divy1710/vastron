import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Calendar,
  User,
  Download,
  FileSpreadsheet,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { PayrollService } from '../services/payroll.service';
import type { Employee, IndividualAttendanceReport } from '../types/payroll.types';
import {
  ROLE_DISPLAY_NAMES,
  SALARY_TYPE_DISPLAY_NAMES,
  ATTENDANCE_STATUS_LABELS,
  PayrollShift,
  AttendanceStatus,
} from '../types/payroll.types';
import {
  exportIndividualAttendancePDF,
  exportIndividualAttendanceExcel,
} from '../utils/payroll-export';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { EmployeePhotoPreviewModal, type PreviewEmployeeInfo } from '../components/EmployeePhotoPreviewModal';

export const IndividualAttendanceReportPage: React.FC = () => {
  const { user } = useAuth();
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10);
  const todayStr = today.toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState<string>(firstDay);
  const [endDate, setEndDate] = useState<string>(todayStr);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeeFilter, setEmployeeFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE' | 'SALARY_DUE'>('ALL');
  const [salaryDueMap, setSalaryDueMap] = useState<Record<string, number>>({});
  const [loadingDueFilter, setLoadingDueFilter] = useState<boolean>(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');

  const [report, setReport] = useState<IndividualAttendanceReport | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingEmployees, setLoadingEmployees] = useState<boolean>(true);
  const [includePhotoInReport, setIncludePhotoInReport] = useState<boolean>(false);
  const [previewEmployee, setPreviewEmployee] = useState<PreviewEmployeeInfo | null>(null);

  // Load employee list for dropdown
  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        setLoadingEmployees(true);
        const res = await PayrollService.getEmployees({ limit: 200 });
        setEmployees(res.items);
        if (res.items.length > 0 && !selectedEmployeeId) {
          setSelectedEmployeeId(res.items[0]._id);
        }
      } catch (err: any) {
        toast.error('Failed to load employee list');
      } finally {
        setLoadingEmployees(false);
      }
    };
    fetchEmployees();
  }, []);

  // Fetch report
  const handleGenerateReport = async () => {
    if (!selectedEmployeeId) {
      toast.error('Please select an employee');
      return;
    }
    try {
      setLoading(true);
      const data = await PayrollService.getIndividualAttendanceReport({
        employeeId: selectedEmployeeId,
        startDate,
        endDate,
      });
      setReport(data);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to generate individual attendance report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (employeeFilter !== 'SALARY_DUE') return;
    const period = (endDate || todayStr).slice(0, 7);
    let cancelled = false;
    const fetchDueMap = async () => {
      try {
        setLoadingDueFilter(true);
        const res = await PayrollService.getSalaryReport({ period });
        if (cancelled) return;
        const map: Record<string, number> = {};
        for (const emp of res.employees) {
          const remaining =
            emp.salary.remainingBalance !== undefined
              ? emp.salary.remainingBalance
              : Math.max(0, Number(((emp.salary.netPayable || 0) - (emp.salary.totalPaid || 0)).toFixed(2)));
          if (remaining > 0.01) {
            map[emp.employeeId] = remaining;
          }
        }
        setSalaryDueMap(map);
      } catch {
        if (!cancelled) toast.error('Failed to load salary due list');
      } finally {
        if (!cancelled) setLoadingDueFilter(false);
      }
    };
    void fetchDueMap();
    return () => {
      cancelled = true;
    };
  }, [employeeFilter, endDate, todayStr]);

  const filteredEmployees = useMemo(() => {
    switch (employeeFilter) {
      case 'ACTIVE':
        return employees.filter((e) => e.isActive);
      case 'INACTIVE':
        return employees.filter((e) => !e.isActive);
      case 'SALARY_DUE':
        return employees.filter((e) => (salaryDueMap[e._id] || 0) > 0.01);
      default:
        return employees;
    }
  }, [employees, employeeFilter, salaryDueMap]);

  useEffect(() => {
    if (filteredEmployees.length === 0) {
      if (selectedEmployeeId) setSelectedEmployeeId('');
      setReport(null);
      return;
    }
    if (!filteredEmployees.some((e) => e._id === selectedEmployeeId)) {
      setSelectedEmployeeId(filteredEmployees[0]!._id);
    }
  }, [filteredEmployees, selectedEmployeeId]);

  useEffect(() => {
    if (selectedEmployeeId) {
      handleGenerateReport();
    }
  }, [selectedEmployeeId]);

  const handleExportPDF = async () => {
    if (!report) return;
    try {
      await exportIndividualAttendancePDF(
        report,
        user?.factoryName || 'Textile Production Unit',
        startDate,
        endDate,
        {
          includePhoto: includePhotoInReport,
          factoryLogo: user?.factoryLogo || '/pwa-192x192.png',
        },
      );
      toast.success('Downloaded Individual Attendance PDF');
    } catch {
      toast.error('Failed to export PDF');
    }
  };

  const handleExportExcel = () => {
    if (!report) return;
    exportIndividualAttendanceExcel(report, user?.factoryName || 'Textile Production Unit', startDate, endDate);
    toast.success('Downloaded Individual Attendance Excel');
  };

  const getStatusBadgeStyle = (status: string) => {
    if (!isLight) {
      return (
        (ATTENDANCE_STATUS_LABELS as any)[status]?.bg ||
        (status === 'UPAD'
          ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
          : 'bg-slate-800 text-slate-300 border-slate-700')
      );
    }
    switch (status) {
      case AttendanceStatus.D:
        return 'bg-emerald-50 text-emerald-800 border-emerald-300';
      case AttendanceStatus.N:
        return 'bg-indigo-50 text-indigo-900 border-indigo-200';
      case AttendanceStatus.DH:
      case AttendanceStatus.NH:
        return 'bg-amber-50 text-amber-900 border-amber-300';
      case AttendanceStatus.A:
        return 'bg-rose-50 text-rose-800 border-rose-300';
      case 'UPAD':
        return 'bg-amber-50 text-amber-900 border-amber-300';
      default:
        return 'bg-[#FAF8F5] text-[#49372B] border-[#E6E0D8]';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
            <FileText className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
            <span>Individual Attendance & Upad Report</span>
          </h2>
          <p className={`text-xs sm:text-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Detailed date-wise attendance records, loom counts, gross earnings, and Upad ledger per employee.
          </p>
        </div>

        {report && (
          <div className="flex flex-wrap items-center gap-3">
            <label className={`flex items-center gap-2 text-xs cursor-pointer select-none border rounded-xl px-3 py-2 ${
              isLight
                ? 'bg-white border-[#E6E0D8] text-[#30251F] hover:bg-[#FAF8F5]'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
            }`}>
              <input
                type="checkbox"
                checked={includePhotoInReport}
                onChange={(e) => setIncludePhotoInReport(e.target.checked)}
                className={`w-4 h-4 rounded cursor-pointer ${
                  isLight ? 'accent-[#49372B]' : 'accent-emerald-500'
                }`}
              />
              <span className="font-medium">Include employee photo in report?</span>
            </label>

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

      {/* Control Box */}
      <div className={`border rounded-2xl p-4 shadow-sm flex flex-wrap items-center gap-3 ${
        isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
      }`}>
        {/* Employee Status / Due Filter */}
        <div className="min-w-[160px]">
          <label className={`block text-[11px] font-semibold mb-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Employee Filter
          </label>
          <select
            value={employeeFilter}
            onChange={(e) => setEmployeeFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE' | 'SALARY_DUE')}
            className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none cursor-pointer ${
              isLight
                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] font-medium focus:border-[#49372B]'
                : 'bg-slate-950 border-slate-700/80 text-slate-200 focus:border-emerald-500'
            }`}
          >
            <option value="ALL">All Employees</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
            <option value="SALARY_DUE">Salary Due</option>
          </select>
        </div>

        {/* Employee Select */}
        <div className="flex-1 min-w-[240px]">
          <label className={`block text-[11px] font-semibold mb-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Select Employee {loadingDueFilter ? '(Loading due list...)' : `(${filteredEmployees.length})`}
          </label>
          <select
            value={selectedEmployeeId}
            onChange={(e) => setSelectedEmployeeId(e.target.value)}
            disabled={loadingEmployees || loadingDueFilter || filteredEmployees.length === 0}
            className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none cursor-pointer disabled:opacity-60 ${
              isLight
                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] font-medium focus:border-[#49372B]'
                : 'bg-slate-950 border-slate-700/80 text-slate-200 focus:border-emerald-500'
            }`}
          >
            {filteredEmployees.length === 0 ? (
              <option value="">No employees match filter</option>
            ) : (
              filteredEmployees.map((emp) => (
                <option key={emp._id} value={emp._id}>
                  {emp.employeeId} — {emp.name} ({ROLE_DISPLAY_NAMES[emp.role] || emp.role})
                  {!emp.isActive ? ' [Inactive]' : ''}
                  {employeeFilter === 'SALARY_DUE' && salaryDueMap[emp._id]
                    ? ` — Due ₹${salaryDueMap[emp._id]!.toFixed(2)}`
                    : ''}
                </option>
              ))
            )}
          </select>
        </div>

        {/* Start Date */}
        <div>
          <label className={`block text-[11px] font-semibold mb-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            From Date
          </label>
          <div className={`flex items-center gap-2 border rounded-xl px-3 py-2 text-xs ${
            isLight ? 'bg-[#FAF8F5] border-[#D8CEC3]' : 'bg-slate-950 border-slate-700/80'
          }`}>
            <Calendar className={`w-3.5 h-3.5 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={`bg-transparent focus:outline-none cursor-pointer ${
                isLight ? 'text-[#30251F] font-semibold' : 'text-slate-200'
              }`}
            />
          </div>
        </div>

        {/* End Date */}
        <div>
          <label className={`block text-[11px] font-semibold mb-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            To Date
          </label>
          <div className={`flex items-center gap-2 border rounded-xl px-3 py-2 text-xs ${
            isLight ? 'bg-[#FAF8F5] border-[#D8CEC3]' : 'bg-slate-950 border-slate-700/80'
          }`}>
            <Calendar className={`w-3.5 h-3.5 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={`bg-transparent focus:outline-none cursor-pointer ${
                isLight ? 'text-[#30251F] font-semibold' : 'text-slate-200'
              }`}
            />
          </div>
        </div>

        <div className="self-end">
          <button
            type="button"
            onClick={handleGenerateReport}
            disabled={loading}
            className={`px-4 py-2 rounded-xl text-xs font-semibold text-white transition-colors flex items-center gap-2 shadow-sm ${
              isLight
                ? 'bg-[#49372B] hover:bg-[#30251F]'
                : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Refresh Report</span>
          </button>
        </div>
      </div>

      {/* Main Report Body */}
      {loading ? (
        <div className={`flex flex-col items-center justify-center py-20 border rounded-2xl ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/50 border-slate-800'
        }`}>
          <Loader2 className={`w-8 h-8 animate-spin mb-3 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
          <p className={`text-sm ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Compiling individual attendance record...</p>
        </div>
      ) : !report ? (
        <div className={`flex flex-col items-center justify-center py-16 border rounded-2xl text-center px-4 ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/50 border-slate-800'
        }`}>
          <User className={`w-12 h-12 mb-3 ${isLight ? 'text-[#92714F]' : 'text-slate-600'}`} />
          <h3 className={`text-base font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Select an employee</h3>
          <p className={`text-xs max-w-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
            Choose an employee and date range above to view their attendance card and statement.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Employee Header Profile Card */}
          <div className={`border rounded-2xl p-5 shadow-sm ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
          }`}>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewEmployee({
                      name: report.employee.name,
                      employeeCode: report.employee.employeeId,
                      role: report.employee.role,
                      photoUrl: report.employee.photoUrl || report.employee.photo,
                    });
                  }}
                  className={`w-14 h-14 rounded-2xl overflow-hidden border transition-all cursor-pointer shadow-md shrink-0 flex items-center justify-center ${
                    isLight
                      ? 'border-[#D8CEC3] bg-[#FAF8F5] hover:border-[#49372B] hover:ring-2 hover:ring-[#B08D62]/30'
                      : 'border-slate-700 bg-slate-800 hover:border-emerald-500 hover:ring-2 hover:ring-emerald-500/30'
                  }`}
                  title="Click to preview employee photo"
                >
                  {report.employee.photoUrl || report.employee.photo ? (
                    <img
                      src={report.employee.photoUrl || report.employee.photo}
                      alt={report.employee.name}
                      onError={(e) => {
                        (e.currentTarget as HTMLElement).style.display = 'none';
                      }}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className={`w-full h-full flex items-center justify-center font-bold text-xl shadow-inner ${
                      isLight
                        ? 'bg-[#FAF8F5] text-[#49372B]'
                        : 'bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-emerald-500/20'
                    }`}>
                      {report.employee.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </button>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className={`text-lg font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{report.employee.name}</h3>
                    <span className={`font-mono text-xs px-2 py-0.5 rounded font-semibold border ${
                      isLight
                        ? 'bg-[#FAF8F5] text-[#49372B] border-[#D8CEC3]'
                        : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                    }`}>
                      {report.employee.employeeId}
                    </span>
                  </div>
                  <p className={`text-xs mt-1 flex items-center gap-3 font-medium ${
                    isLight ? 'text-[#6B5B52]' : 'text-slate-400'
                  }`}>
                    <span>Role: {ROLE_DISPLAY_NAMES[report.employee.role] || report.employee.role}</span>
                    <span>•</span>
                    <span>Joined: {report.employee.joiningDate}</span>
                    {report.employee.mobileNumber && (
                      <>
                        <span>•</span>
                        <span>Mobile: {report.employee.mobileNumber}</span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className={`border rounded-xl p-3 text-xs ${
                isLight
                  ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F]'
                  : 'bg-slate-950/80 border-slate-800 text-slate-300'
              }`}>
                <span className={`font-semibold block uppercase tracking-wider text-[10px] mb-1 ${
                  isLight ? 'text-[#92714F]' : 'text-emerald-400'
                }`}>
                  Salary Scheme
                </span>
                <p className="font-medium">{SALARY_TYPE_DISPLAY_NAMES[report.employee.salaryConfig.salaryType]}</p>
                <p className={`font-mono font-bold mt-0.5 ${isLight ? 'text-[#49372B]' : 'text-slate-200'}`}>
                  {report.employee.salaryConfig.salaryType === 'KARIGAR_MACHINE_BASED'
                    ? `₹${report.employee.salaryConfig.perMachineRate || 0} / machine`
                    : `₹${report.employee.salaryConfig.dailyRate || 0} / day`}
                </p>
              </div>
            </div>
          </div>

          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className={`border rounded-xl p-3 ${
              isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
            }`}>
              <p className={`text-[11px] uppercase tracking-wider font-semibold ${
                isLight ? 'text-emerald-800' : 'text-emerald-400'
              }`}>Present Days</p>
              <p className={`text-2xl font-bold mt-1 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                {report.summary.totalPresentDays} <span className="text-xs font-normal">days</span>
              </p>
            </div>
            <div className={`border rounded-xl p-3 ${
              isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
            }`}>
              <p className={`text-[11px] uppercase tracking-wider font-semibold ${
                isLight ? 'text-amber-800' : 'text-amber-400'
              }`}>Half-Days</p>
              <p className={`text-2xl font-bold mt-1 ${isLight ? 'text-amber-700' : 'text-amber-400'}`}>
                {report.summary.dayHalf + report.summary.nightHalf}
              </p>
            </div>
            <div className={`border rounded-xl p-3 ${
              isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
            }`}>
              <p className={`text-[11px] uppercase tracking-wider font-semibold ${
                isLight ? 'text-rose-800' : 'text-rose-400'
              }`}>Absent Days</p>
              <p className={`text-2xl font-bold mt-1 ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>{report.summary.absent}</p>
            </div>
            <div className={`border rounded-xl p-3 ${
              isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
            }`}>
              <p className={`text-[11px] uppercase tracking-wider font-semibold ${
                isLight ? 'text-[#92714F]' : 'text-cyan-400'
              }`}>Karigar Looms</p>
              <p className={`text-2xl font-bold mt-1 ${isLight ? 'text-[#49372B]' : 'text-cyan-400'}`}>
                {report.summary.totalMachineCount ?? '—'}
              </p>
            </div>
            <div className={`border rounded-xl p-3 ${
              isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
            }`}>
              <p className={`text-[11px] uppercase tracking-wider font-semibold ${
                isLight ? 'text-amber-900' : 'text-amber-400'
              }`}>Total Upad</p>
              <p className={`text-2xl font-bold mt-1 ${isLight ? 'text-amber-800' : 'text-amber-400'}`}>
                ₹{report.summary.totalUpad.toLocaleString('en-IN')}
              </p>
            </div>
            <div className={`border rounded-xl p-3 ${
              isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
            }`}>
              <p className={`text-[11px] uppercase tracking-wider font-semibold ${
                isLight ? 'text-[#92714F]' : 'text-blue-400'
              }`}>Gross Earned</p>
              <p className={`text-2xl font-bold mt-1 ${isLight ? 'text-[#49372B]' : 'text-blue-400'}`}>
                ₹{report.summary.totalGrossSalary.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {/* Date-wise Table */}
          <div className={`border rounded-2xl overflow-hidden shadow-sm ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
          }`}>
            <div className={`p-4 border-b flex items-center justify-between ${
              isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800'
            }`}>
              <h4 className={`text-sm font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Date-wise Shift Logs</h4>
              <span className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{report.dateRecords.length} recorded shift entries</span>
            </div>

            {report.dateRecords.length === 0 ? (
              <div className={`py-12 text-center text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                No attendance entries recorded for this employee in the selected date range.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className={`w-full text-left text-sm ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                  <thead className={`text-xs uppercase tracking-wider border-b ${
                    isLight
                      ? 'bg-[#FAF8F5] text-[#92714F] border-[#E6E0D8]'
                      : 'bg-slate-950/80 text-slate-400 border-slate-800'
                  }`}>
                    <tr>
                      <th className="py-3 px-4 font-semibold">Date</th>
                      <th className="py-3 px-4 font-semibold">Shift</th>
                      <th className="py-3 px-4 font-semibold text-center">Status</th>
                      <th className="py-3 px-4 font-semibold text-center">Karigar Looms</th>
                      <th className="py-3 px-4 font-semibold text-right">Gross (₹)</th>
                      <th className="py-3 px-4 font-semibold text-right">Daily Upad (₹)</th>
                      <th className="py-3 px-4 font-semibold min-w-[200px] max-w-sm">Notes / Reason</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y text-xs ${
                    isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'
                  }`}>
                    {report.dateRecords.map((r, idx) => (
                      <tr
                        key={`${r.date}-${r.shift}-${idx}`}
                        className={`transition-colors ${
                          isLight ? 'hover:bg-[#FAF8F5]/80' : 'hover:bg-slate-800/30'
                        }`}
                      >
                        <td className={`py-3 px-4 font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{r.date}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                              r.shift === PayrollShift.DAY
                                ? isLight
                                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                                  : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                : r.shift === PayrollShift.NIGHT
                                ? isLight
                                  ? 'bg-indigo-50 text-indigo-900 border-indigo-200'
                                  : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
                                : isLight
                                ? 'bg-[#FAF8F5] text-[#6B5B52] border-[#D8CEC3]'
                                : 'bg-slate-800 text-slate-400 border border-slate-700/60'
                            }`}
                          >
                            {r.shift || '—'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-bold border ${getStatusBadgeStyle(
                              r.status
                            )}`}
                          >
                            {(ATTENDANCE_STATUS_LABELS as any)[r.status]?.label || r.status || '—'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-mono">
                          {r.machineCount !== undefined && r.machineCount > 0 ? (
                            <span className={`font-bold ${isLight ? 'text-[#49372B]' : 'text-cyan-400'}`}>{r.machineCount}</span>
                          ) : (
                            <span className={isLight ? 'text-[#8A786E]' : 'text-slate-600'}>—</span>
                          )}
                        </td>
                        <td className={`py-3 px-4 text-right font-mono font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                          ₹{r.grossSalary?.toFixed(2) || '0.00'}
                        </td>
                        <td className={`py-3 px-4 text-right font-mono font-bold ${isLight ? 'text-amber-800' : 'text-amber-400'}`}>
                          {r.upad > 0 ? `₹${r.upad.toLocaleString('en-IN')}` : '—'}
                        </td>
                        <td className={`py-3 px-4 italic min-w-[200px] max-w-sm break-words whitespace-normal ${
                          isLight ? 'text-[#6B5B52]' : 'text-slate-400'
                        }`}>
                          {r.notes || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Employee Photo Preview Modal */}
      <EmployeePhotoPreviewModal
        isOpen={Boolean(previewEmployee)}
        onClose={() => setPreviewEmployee(null)}
        employee={previewEmployee}
      />
    </div>
  );
};
