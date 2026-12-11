import React, { useState, useEffect, useMemo } from 'react';
import {
  History,
  Calendar,
  Search,
  Sun,
  Moon,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { PayrollService } from '../services/payroll.service';
import type { AttendanceHistoryRecord } from '../types/payroll.types';
import {
  PayrollShift,
  AttendanceStatus,
  EmployeeRole,
  ROLE_DISPLAY_NAMES,
  ATTENDANCE_STATUS_LABELS,
} from '../types/payroll.types';
import { EmployeePhotoPreviewModal, type PreviewEmployeeInfo } from '../components/EmployeePhotoPreviewModal';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';

export const AttendanceHistoryPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  // Default to current month start and today
  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10);
  const todayStr = today.toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState<string>(firstDay);
  const [endDate, setEndDate] = useState<string>(todayStr);
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [shiftFilter, setShiftFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [search, setSearch] = useState<string>('');

  const [records, setRecords] = useState<AttendanceHistoryRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [previewEmployee, setPreviewEmployee] = useState<PreviewEmployeeInfo | null>(null);

  const loadHistory = async () => {
    try {
      setLoading(true);
      const res = await PayrollService.getAttendanceHistory({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        role: roleFilter ? (roleFilter as EmployeeRole) : undefined,
        shift: shiftFilter ? (shiftFilter as PayrollShift) : undefined,
        status: statusFilter ? (statusFilter as AttendanceStatus) : undefined,
      });
      setRecords(res);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load attendance history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [startDate, endDate, roleFilter, shiftFilter, statusFilter]);

  // Client-side search filtering
  const filteredRecords = useMemo(() => {
    if (!search.trim()) return records;
    const q = search.toLowerCase();
    return records.filter((r) => {
      const empName = (r.name || r.employeeName || '').toLowerCase();
      const empCode = (r.employeeCode || r.employeeIdSnapshot || '').toLowerCase();
      const notes = (r.notes || '').toLowerCase();
      return empName.includes(q) || empCode.includes(q) || notes.includes(q);
    });
  }, [records, search]);

  // Summary Metrics
  const summary = useMemo(() => {
    let present = 0;
    let halfDay = 0;
    let absent = 0;
    let totalUpad = 0;
    let totalGross = 0;

    for (const r of filteredRecords) {
      if (r.status === AttendanceStatus.D || r.status === AttendanceStatus.N) present++;
      else if (r.status === AttendanceStatus.DH || r.status === AttendanceStatus.NH) halfDay++;
      else if (r.status === AttendanceStatus.A) absent++;

      totalUpad += r.upad || 0;
      totalGross += r.calculatedGross || 0;
    }

    return {
      total: filteredRecords.length,
      present,
      halfDay,
      absent,
      totalUpad,
      totalGross: Number(totalGross.toFixed(2)),
    };
  }, [filteredRecords]);

  const getStatusBadgeStyle = (status: AttendanceStatus) => {
    if (!isLight) {
      return ATTENDANCE_STATUS_LABELS[status]?.bg || 'bg-slate-800 text-slate-300 border-slate-700';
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
      default:
        return 'bg-[#FAF8F5] text-[#49372B] border-[#E6E0D8]';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
            <History className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
            <span>Attendance History Logs</span>
          </h2>
          <p className={`text-xs sm:text-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Historical records of employee attendance, shifts, loom counts, and daily Upad advances.
          </p>
        </div>
        <ViewModeToggle mode={viewMode} onChange={setViewMode} className="sm:hidden shrink-0" />
      </div>

      {/* Filter Bar */}
      <div className={`border rounded-2xl p-4 shadow-sm flex flex-wrap items-center gap-3 ${
        isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
      }`}>
        <div className={`flex items-center gap-2 border rounded-xl px-3 py-2 text-xs ${
          isLight ? 'bg-[#FAF8F5] border-[#D8CEC3]' : 'bg-slate-950 border-slate-700/80'
        }`}>
          <Calendar className={`w-3.5 h-3.5 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
          <span className={isLight ? 'text-[#6B5B52] font-medium' : 'text-slate-400'}>From:</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={`bg-transparent focus:outline-none cursor-pointer ${
              isLight ? 'text-[#30251F] font-semibold' : 'text-slate-200'
            }`}
          />
        </div>

        <div className={`flex items-center gap-2 border rounded-xl px-3 py-2 text-xs ${
          isLight ? 'bg-[#FAF8F5] border-[#D8CEC3]' : 'bg-slate-950 border-slate-700/80'
        }`}>
          <Calendar className={`w-3.5 h-3.5 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
          <span className={isLight ? 'text-[#6B5B52] font-medium' : 'text-slate-400'}>To:</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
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

        <div>
          <select
            value={shiftFilter}
            onChange={(e) => setShiftFilter(e.target.value)}
            className={`border rounded-xl px-3 py-2 text-xs focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] font-medium focus:border-[#49372B]'
                : 'bg-slate-950 border-slate-700/80 text-slate-200 focus:border-emerald-500'
            }`}
          >
            <option value="">All Shifts</option>
            <option value={PayrollShift.DAY}>Day Shift</option>
            <option value={PayrollShift.NIGHT}>Night Shift</option>
          </select>
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`border rounded-xl px-3 py-2 text-xs focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] font-medium focus:border-[#49372B]'
                : 'bg-slate-950 border-slate-700/80 text-slate-200 focus:border-emerald-500'
            }`}
          >
            <option value="">All Statuses</option>
            <option value={AttendanceStatus.D}>D (Day Present)</option>
            <option value={AttendanceStatus.N}>N (Night Present)</option>
            <option value={AttendanceStatus.DH}>DH (Day Half-Day)</option>
            <option value={AttendanceStatus.NH}>NH (Night Half-Day)</option>
            <option value={AttendanceStatus.A}>A (Absent)</option>
          </select>
        </div>

        <div className="flex-1 min-w-[200px] relative">
          <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${
            isLight ? 'text-[#92714F]' : 'text-slate-500'
          }`} />
          <input
            type="text"
            placeholder="Search name, code, remark..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`w-full pl-9 pr-3 py-2 border rounded-xl text-xs focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] placeholder:text-[#92714F] focus:border-[#49372B]'
                : 'bg-slate-950 border-slate-700/80 text-slate-200 placeholder:text-slate-500 focus:border-emerald-500'
            }`}
          />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className={`border rounded-xl p-3 ${
          isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${
            isLight ? 'text-[#92714F]' : 'text-slate-400'
          }`}>Total Logs</p>
          <p className={`text-xl font-bold mt-1 ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{summary.total}</p>
        </div>
        <div className={`border rounded-xl p-3 ${
          isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${
            isLight ? 'text-emerald-800' : 'text-emerald-400'
          }`}>Present</p>
          <p className={`text-xl font-bold mt-1 ${
            isLight ? 'text-emerald-700' : 'text-emerald-400'
          }`}>{summary.present}</p>
        </div>
        <div className={`border rounded-xl p-3 ${
          isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${
            isLight ? 'text-amber-800' : 'text-amber-400'
          }`}>Half-Days</p>
          <p className={`text-xl font-bold mt-1 ${
            isLight ? 'text-amber-700' : 'text-amber-400'
          }`}>{summary.halfDay}</p>
        </div>
        <div className={`border rounded-xl p-3 ${
          isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${
            isLight ? 'text-rose-800' : 'text-rose-400'
          }`}>Absents</p>
          <p className={`text-xl font-bold mt-1 ${
            isLight ? 'text-rose-700' : 'text-rose-400'
          }`}>{summary.absent}</p>
        </div>
        <div className={`border rounded-xl p-3 ${
          isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${
            isLight ? 'text-amber-900' : 'text-amber-400'
          }`}>Total Upad</p>
          <p className={`text-xl font-bold mt-1 ${
            isLight ? 'text-amber-800' : 'text-amber-400'
          }`}>₹{summary.totalUpad.toLocaleString('en-IN')}</p>
        </div>
        <div className={`border rounded-xl p-3 ${
          isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${
            isLight ? 'text-[#92714F]' : 'text-blue-400'
          }`}>Gross Earned</p>
          <p className={`text-xl font-bold mt-1 ${
            isLight ? 'text-[#49372B]' : 'text-blue-400'
          }`}>₹{summary.totalGross.toLocaleString('en-IN')}</p>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className={`flex flex-col items-center justify-center py-20 border rounded-2xl ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/50 border-slate-800'
        }`}>
          <Loader2 className={`w-8 h-8 animate-spin mb-3 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
          <p className={`text-sm ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Loading history logs...</p>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className={`flex flex-col items-center justify-center py-16 border rounded-2xl text-center px-4 ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/50 border-slate-800'
        }`}>
          <History className={`w-12 h-12 mb-3 ${isLight ? 'text-[#92714F]' : 'text-slate-600'}`} />
          <h3 className={`text-base font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>No attendance records found</h3>
          <p className={`text-xs max-w-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
            Try adjusting your date range or filters.
          </p>
        </div>
      ) : (
        <>
          {viewMode === 'card' && (
            <div className="sm:hidden grid grid-cols-1 gap-3">
              {filteredRecords.map((r, idx) => (
                <div
                  key={`${r.sheetId}-${r.employeeId}-card-${idx}`}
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
                            name: r.name || r.employeeName || 'Employee',
                            employeeCode: r.employeeCode || r.employeeIdSnapshot,
                            role: r.role,
                            photoUrl: r.photoUrl || (r as any).photo,
                          })
                        }
                        className={`w-9 h-9 rounded-full overflow-hidden border flex items-center justify-center text-xs shrink-0 ${
                          isLight ? 'border-[#D8CEC3] bg-[#FAF8F5]' : 'border-slate-700 bg-slate-800'
                        }`}
                      >
                        {r.photoUrl || (r as any).photo ? (
                          <img src={r.photoUrl || (r as any).photo} alt={r.name || 'Employee'} className="w-full h-full object-cover" />
                        ) : (
                          <span className={`font-bold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                            {(r.name || r.employeeName || 'E').slice(0, 1).toUpperCase()}
                          </span>
                        )}
                      </button>
                      <div>
                        <div className={`font-semibold text-sm ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                          {r.name || r.employeeName || 'Employee unavailable'}
                        </div>
                        <div className={`text-[11px] font-mono ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>
                          {r.employeeCode || r.employeeIdSnapshot || '—'} · {ROLE_DISPLAY_NAMES[r.role] || r.role}
                        </div>
                      </div>
                    </div>
                    <span className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-bold border ${getStatusBadgeStyle(r.status)}`}>
                      {r.status}
                    </span>
                  </div>

                  <div className={`grid grid-cols-3 gap-2 pt-2 border-t text-xs ${
                    isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                  }`}>
                    <div>
                      <span className={`block text-[10px] uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Date</span>
                      <span className="font-semibold">{r.date} ({r.shift === PayrollShift.DAY ? 'Day' : 'Night'})</span>
                    </div>
                    <div>
                      <span className={`block text-[10px] uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Gross</span>
                      <span className="font-mono font-semibold">₹{r.calculatedGross?.toFixed(2) || '0.00'}</span>
                    </div>
                    <div>
                      <span className={`block text-[10px] uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Upad</span>
                      <span className={`font-mono font-semibold ${isLight ? 'text-amber-800' : 'text-amber-400'}`}>
                        {r.upad > 0 ? `₹${r.upad}` : '—'}
                      </span>
                    </div>
                  </div>

                  {(r.machineCount || r.notes) && (
                    <div className={`text-xs flex flex-wrap items-center justify-between gap-2 ${
                      isLight ? 'text-[#6B5B52]' : 'text-slate-400'
                    }`}>
                      {r.machineCount !== undefined && r.machineCount > 0 && (
                        <span>Looms: <strong className="font-mono">{r.machineCount}</strong></span>
                      )}
                      {r.notes && <span className="italic">{r.notes}</span>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className={`${viewMode === 'card' ? 'hidden sm:block' : ''} border rounded-2xl overflow-hidden shadow-sm ${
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
                  <th className="py-3 px-4 font-semibold">Date & Shift</th>
                  <th className="py-3 px-4 font-semibold">Employee</th>
                  <th className="py-3 px-4 font-semibold">Role</th>
                  <th className="py-3 px-4 font-semibold text-center">Status</th>
                  <th className="py-3 px-4 font-semibold text-center">Karigar Looms</th>
                  <th className="py-3 px-4 font-semibold text-right">Gross Earned</th>
                  <th className="py-3 px-4 font-semibold text-right">Daily Upad</th>
                  <th className="py-3 px-4 font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody className={`divide-y text-xs ${
                isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'
              }`}>
                {filteredRecords.map((r, idx) => (
                  <tr
                    key={`${r.sheetId}-${r.employeeId}-${idx}`}
                    className={`transition-colors ${
                      isLight ? 'hover:bg-[#FAF8F5]/80' : 'hover:bg-slate-800/30'
                    }`}
                  >
                    {/* Date & Shift */}
                    <td className="py-3 px-4">
                      <div className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{r.date}</div>
                      <div className="flex items-center gap-1 mt-0.5">
                        {r.shift === PayrollShift.DAY ? (
                          <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                            isLight ? 'text-amber-800' : 'text-amber-400'
                          }`}>
                            <Sun className="w-3 h-3" /> Day
                          </span>
                        ) : (
                          <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                            isLight ? 'text-indigo-900' : 'text-indigo-400'
                          }`}>
                            <Moon className="w-3 h-3" /> Night
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Employee */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewEmployee({
                              name: r.name || r.employeeName || 'Employee',
                              employeeCode: r.employeeCode || r.employeeIdSnapshot,
                              role: r.role,
                              photoUrl: r.photoUrl || (r as any).photo,
                            });
                          }}
                          className={`w-8 h-8 rounded-full overflow-hidden border flex items-center justify-center text-xs shrink-0 transition-all cursor-pointer ${
                            isLight
                              ? 'border-[#D8CEC3] bg-[#FAF8F5] hover:border-[#49372B] hover:ring-2 hover:ring-[#B08D62]/30'
                              : 'border-slate-700 bg-slate-800 hover:border-emerald-500 hover:ring-2 hover:ring-emerald-500/30'
                          }`}
                          title="Click to preview employee photo"
                        >
                          {r.photoUrl || (r as any).photo ? (
                            <img
                              src={r.photoUrl || (r as any).photo}
                              alt={r.name || r.employeeName || 'Employee'}
                              onError={(e) => {
                                (e.currentTarget as HTMLElement).style.display = 'none';
                              }}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className={`font-bold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                              {(r.name || r.employeeName || 'E').slice(0, 1).toUpperCase()}
                            </span>
                          )}
                        </button>
                        <div>
                          <div className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                            {r.name || r.employeeName || (
                              <span className="text-rose-600 italic">Employee unavailable</span>
                            )}
                          </div>
                          <div className={`font-mono text-[11px] font-medium ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>
                            {r.employeeCode || r.employeeIdSnapshot || '—'}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Role */}
                    <td className={`py-3 px-4 font-medium ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                      {ROLE_DISPLAY_NAMES[r.role] || r.role}
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-bold border ${getStatusBadgeStyle(r.status)}`}>
                        {r.status}
                      </span>
                    </td>

                    {/* Karigar Looms */}
                    <td className="py-3 px-4 text-center font-mono">
                      {r.machineCount !== undefined && r.machineCount > 0 ? (
                        <span className={`font-bold ${isLight ? 'text-[#49372B]' : 'text-cyan-400'}`}>{r.machineCount}</span>
                      ) : (
                        <span className={isLight ? 'text-[#8A786E]' : 'text-slate-600'}>—</span>
                      )}
                    </td>

                    {/* Gross */}
                    <td className={`py-3 px-4 text-right font-mono font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                      ₹{r.calculatedGross?.toFixed(2) || '0.00'}
                    </td>

                    {/* Upad */}
                    <td className={`py-3 px-4 text-right font-mono font-semibold ${isLight ? 'text-amber-800' : 'text-amber-400'}`}>
                      {r.upad > 0 ? `₹${r.upad}` : '—'}
                    </td>

                    {/* Notes */}
                    <td className={`py-3 px-4 italic ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                      {r.notes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </>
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
