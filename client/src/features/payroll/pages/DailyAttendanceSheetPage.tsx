import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  CalendarCheck,
  Calendar,
  Save,
  CheckCircle2,
  Loader2,
  Users,
  Search,
  X,
  ChevronDown,
  ChevronUp,
  Check,
  AlertTriangle,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  GripVertical,
} from 'lucide-react';
import { toast } from 'sonner';
import { PayrollService } from '../services/payroll.service';
import type { Employee, AttendanceEntryItem } from '../types/payroll.types';
import {
  AttendanceStatus,
  EmployeeRole,
  ROLE_DISPLAY_NAMES,
} from '../types/payroll.types';
import { EmployeePhotoPreviewModal, type PreviewEmployeeInfo } from '../components/EmployeePhotoPreviewModal';
import { useTheme } from '@/context/ThemeContext';

interface SheetRowState {
  employee: Employee;
  status: AttendanceStatus;
  machineCount: number;
  upadAmount: number;
  grossEarned: number;
  isGrossOverridden: boolean;
  notes: string;
}

// Compute standard auto-calculated gross per row based on role and status
const computeAutoGross = (employee: Employee, status: AttendanceStatus, machineCount: number): number => {
  if (employee.role === EmployeeRole.KARIGAR) {
    const rate = employee.salaryConfig.perMachineRate || 0;
    if (status === AttendanceStatus.D || status === AttendanceStatus.N) {
      return machineCount * rate;
    } else if (status === AttendanceStatus.DH || status === AttendanceStatus.NH) {
      return machineCount * rate * 0.5;
    }
    return 0;
  } else {
    const rate = employee.salaryConfig.dailyRate || 0;
    if (status === AttendanceStatus.D || status === AttendanceStatus.N) {
      return rate;
    } else if (status === AttendanceStatus.DH || status === AttendanceStatus.NH) {
      return rate * 0.5;
    }
    return 0;
  }
};

export const DailyAttendanceSheetPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [sheetNotes, setSheetNotes] = useState<string>('');
  const [isSavedBefore, setIsSavedBefore] = useState<boolean>(false);

  const [rows, setRows] = useState<SheetRowState[]>([]);
  const [previewEmployee, setPreviewEmployee] = useState<PreviewEmployeeInfo | null>(null);

  // ── Unsaved Changes State & Confirm Interceptor ──
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [pendingDate, setPendingDate] = useState<string | null>(null);
  const [showUnsavedConfirm, setShowUnsavedConfirm] = useState<boolean>(false);

  // ── Custom Employee Order Modal ──
  const [orderModalOpen, setOrderModalOpen] = useState<boolean>(false);
  const [orderingEmployees, setOrderingEmployees] = useState<Employee[]>([]);
  const [savingOrder, setSavingOrder] = useState<boolean>(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // ── Single Multi-Select Employee Filter ──
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [isFilterActive, setIsFilterActive] = useState<boolean>(false);
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState<string>('');
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState<boolean>(false);
  const filterDropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (filterDropdownRef.current && !filterDropdownRef.current.contains(e.target as Node)) {
        setIsFilterDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Load eligible employees and existing sheet
  const loadSheet = async () => {
    try {
      setLoading(true);
      const [eligibleEmps, existingSheet] = await Promise.all([
        PayrollService.getEligibleEmployees(selectedDate),
        PayrollService.getAttendanceSheet(selectedDate),
      ]);

      const defaultPresentStatus = AttendanceStatus.D;

      if (existingSheet && existingSheet.entries.length > 0) {
        setIsSavedBefore(true);
        setSheetNotes(existingSheet.notes || '');

        // Map existing entries
        const mappedRows: SheetRowState[] = eligibleEmps.map((emp) => {
          const entry = existingSheet.entries.find(
            (e) => e.employeeId.toString() === emp._id.toString() || e.employeeIdSnapshot === emp.employeeId,
          );
          if (entry) {
            const autoGross = computeAutoGross(emp, entry.status, entry.machineCount ?? 0);
            const isGrossOverridden =
              entry.isGrossOverridden === true ||
              (entry.calculatedGrossSalary !== undefined &&
                Math.abs(entry.calculatedGrossSalary - autoGross) > 0.01);
            const grossAmt =
              entry.calculatedGrossSalary !== undefined ? entry.calculatedGrossSalary : autoGross;

            return {
              employee: emp,
              status: entry.status,
              machineCount: entry.machineCount ?? 0,
              upadAmount: entry.upadAmount ?? 0,
              grossEarned: grossAmt,
              isGrossOverridden,
              notes: entry.notes ?? '',
            };
          }
          const defaultAutoGross = computeAutoGross(emp, defaultPresentStatus, 0);
          return {
            employee: emp,
            status: defaultPresentStatus,
            machineCount: 0,
            upadAmount: 0,
            grossEarned: defaultAutoGross,
            isGrossOverridden: false,
            notes: '',
          };
        });
        setRows(mappedRows);
      } else {
        setIsSavedBefore(false);
        setSheetNotes('');
        const mappedRows: SheetRowState[] = eligibleEmps.map((emp) => {
          const defaultAutoGross = computeAutoGross(emp, defaultPresentStatus, 0);
          return {
            employee: emp,
            status: defaultPresentStatus,
            machineCount: 0,
            upadAmount: 0,
            grossEarned: defaultAutoGross,
            isGrossOverridden: false,
            notes: '',
          };
        });
        setRows(mappedRows);
      }

      // Reset filter and unsaved flag on fresh load
      setSelectedEmployeeIds([]);
      setIsFilterActive(false);
      setEmployeeSearchQuery('');
      setHasUnsavedChanges(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load attendance sheet');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSheet();
  }, [selectedDate]);

  // Date switch interceptor
  const handleDateChange = (newDate: string) => {
    if (newDate === selectedDate) return;
    if (hasUnsavedChanges) {
      setPendingDate(newDate);
      setShowUnsavedConfirm(true);
    } else {
      setSelectedDate(newDate);
    }
  };

  // ── Employee Filter Handlers ──
  const handleToggleEmployee = (id: string) => {
    let currentSet: Set<string>;
    if (!isFilterActive) {
      // By default all are shown; clicking one employee isolates or toggles that employee
      currentSet = new Set(rows.map((r) => r.employee._id));
    } else {
      currentSet = new Set(selectedEmployeeIds);
    }

    if (currentSet.has(id)) {
      currentSet.delete(id);
    } else {
      currentSet.add(id);
    }

    const nextList = Array.from(currentSet);
    if (nextList.length === 0 || nextList.length === rows.length) {
      setSelectedEmployeeIds(nextList.length === rows.length ? nextList : []);
      setIsFilterActive(nextList.length !== 0 && nextList.length < rows.length);
    } else {
      setSelectedEmployeeIds(nextList);
      setIsFilterActive(true);
    }
  };

  const handleSelectAll = () => {
    setSelectedEmployeeIds(rows.map((r) => r.employee._id));
    setIsFilterActive(false); // All shown by default
    toast.info('All eligible employees selected');
  };

  const handleClearSelection = () => {
    setSelectedEmployeeIds([]);
    setIsFilterActive(false); // Displays all eligible employees again
    toast.info('Filter cleared. Displaying all eligible employees.');
  };

  const handleRemoveEmployee = (id: string) => {
    const currentList = isFilterActive && selectedEmployeeIds.length > 0
      ? selectedEmployeeIds
      : rows.map((r) => r.employee._id);
    const nextList = currentList.filter((empId) => empId !== id);
    if (nextList.length === 0) {
      handleClearSelection();
    } else {
      setSelectedEmployeeIds(nextList);
      setIsFilterActive(true);
    }
  };

  // Dropdown filtered employees based on search query
  const filteredEmployeesForDropdown = useMemo(() => {
    const q = employeeSearchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.employee.name.toLowerCase().includes(q) ||
        r.employee.employeeId.toLowerCase().includes(q) ||
        r.employee.role.toLowerCase().includes(q),
    );
  }, [rows, employeeSearchQuery]);

  // Selected employees list for chips
  const selectedEmployeesList = useMemo(() => {
    const idSet = new Set(selectedEmployeeIds);
    return rows.filter((r) => idSet.has(r.employee._id)).map((r) => r.employee);
  }, [rows, selectedEmployeeIds]);

  // Rows displayed in the table (filtered vs all)
  const displayedRows = useMemo(() => {
    if (!isFilterActive || selectedEmployeeIds.length === 0) {
      return rows;
    }
    const idSet = new Set(selectedEmployeeIds);
    return rows.filter((r) => idSet.has(r.employee._id));
  }, [rows, isFilterActive, selectedEmployeeIds]);

  // Handle row mutations keyed by employeeId (preserves state across filtering)
  const handleStatusChange = (empId: string, newStatus: AttendanceStatus) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.employee._id !== empId) return r;
        const nextGross = r.isGrossOverridden
          ? r.grossEarned
          : computeAutoGross(r.employee, newStatus, r.machineCount);
        return {
          ...r,
          status: newStatus,
          grossEarned: nextGross,
        };
      }),
    );
    setHasUnsavedChanges(true);
  };

  const handleMachineCountChange = (empId: string, count: number) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.employee._id !== empId) return r;
        const safeCount = Math.max(0, count);
        const nextGross = r.isGrossOverridden
          ? r.grossEarned
          : computeAutoGross(r.employee, r.status, safeCount);
        return {
          ...r,
          machineCount: safeCount,
          grossEarned: nextGross,
        };
      }),
    );
    setHasUnsavedChanges(true);
  };

  const handleUpadChange = (empId: string, amount: number) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.employee._id !== empId) return r;
        return { ...r, upadAmount: Math.max(0, amount) };
      }),
    );
    setHasUnsavedChanges(true);
  };

  const handleGrossEarnedChange = (empId: string, valStr: string) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.employee._id !== empId) return r;
        const parsed = parseFloat(valStr);
        const num = isNaN(parsed) ? 0 : Math.max(0, parsed);
        return {
          ...r,
          grossEarned: num,
          isGrossOverridden: true,
        };
      }),
    );
    setHasUnsavedChanges(true);
  };

  const handleResetGross = (empId: string) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.employee._id !== empId) return r;
        const autoGross = computeAutoGross(r.employee, r.status, r.machineCount);
        return {
          ...r,
          grossEarned: autoGross,
          isGrossOverridden: false,
        };
      }),
    );
    setHasUnsavedChanges(true);
  };

  const handleNotesChange = (empId: string, notes: string) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.employee._id !== empId) return r;
        return { ...r, notes };
      }),
    );
    setHasUnsavedChanges(true);
  };

  const handleSheetNotesChange = (notes: string) => {
    setSheetNotes(notes);
    setHasUnsavedChanges(true);
  };

  const handleMarkAll = (targetStatus: AttendanceStatus) => {
    const targetIds = new Set(displayedRows.map((r) => r.employee._id));
    setRows((prev) =>
      prev.map((r) => {
        if (!targetIds.has(r.employee._id)) return r;
        const nextGross = r.isGrossOverridden
          ? r.grossEarned
          : computeAutoGross(r.employee, targetStatus, r.machineCount);
        return {
          ...r,
          status: targetStatus,
          grossEarned: nextGross,
        };
      }),
    );
    setHasUnsavedChanges(true);
    const label = targetStatus === AttendanceStatus.D ? 'Day (D)' : 'Night (N)';
    toast.info(`Marked ${displayedRows.length} employee(s) as ${label}`);
  };

  // Summary Metrics based on displayedRows
  const summary = useMemo(() => {
    let dayCount = 0;
    let nightCount = 0;
    let halfDay = 0;
    let absent = 0;
    let totalMachines = 0;
    let totalUpad = 0;
    let totalGross = 0;

    for (const row of displayedRows) {
      if (row.status === AttendanceStatus.D) {
        dayCount++;
      } else if (row.status === AttendanceStatus.N) {
        nightCount++;
      } else if (row.status === AttendanceStatus.DH || row.status === AttendanceStatus.NH) {
        halfDay++;
      } else if (row.status === AttendanceStatus.A) {
        absent++;
      }

      if (row.employee.role === EmployeeRole.KARIGAR) {
        totalMachines += row.machineCount;
      }
      totalUpad += row.upadAmount;
      totalGross += row.grossEarned;
    }

    return {
      eligible: displayedRows.length,
      present: dayCount + nightCount,
      dayCount,
      nightCount,
      halfDay,
      absent,
      totalMachines,
      totalUpad,
      totalGross: Number(totalGross.toFixed(2)),
    };
  }, [displayedRows]);

  // Save Attendance Sheet for displayed / selected employees
  const handleSaveSheet = async (): Promise<boolean> => {
    if (displayedRows.length === 0) {
      toast.error('No employees to save.');
      return false;
    }
    try {
      setSaving(true);
      const entries: AttendanceEntryItem[] = displayedRows.map((r) => ({
        employeeId: r.employee._id,
        status: r.status,
        machineCount: r.employee.role === EmployeeRole.KARIGAR ? r.machineCount : undefined,
        upadAmount: typeof r.upadAmount === 'number' && r.upadAmount >= 0 ? r.upadAmount : 0,
        grossEarned: Number(r.grossEarned.toFixed(2)),
        isGrossOverridden: r.isGrossOverridden,
        notes: r.notes.trim() || undefined,
      }));

      await PayrollService.saveAttendanceSheet({
        attendanceDate: selectedDate,
        entries,
        notes: sheetNotes.trim() || undefined,
      });

      setIsSavedBefore(true);
      setHasUnsavedChanges(false);
      toast.success(
        `Attendance Sheet for ${selectedDate} saved successfully for ${displayedRows.length} employee(s)! Upad synced to ledger.`,
      );
      return true;
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save attendance sheet');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndSwitch = async () => {
    const ok = await handleSaveSheet();
    if (ok) {
      if (pendingDate) {
        setSelectedDate(pendingDate);
        setPendingDate(null);
      }
      setShowUnsavedConfirm(false);
    }
  };

  const handleDiscardAndSwitch = () => {
    if (pendingDate) {
      setSelectedDate(pendingDate);
      setPendingDate(null);
    }
    setHasUnsavedChanges(false);
    setShowUnsavedConfirm(false);
    toast.info('Discarded unsaved changes');
  };

  const openOrderModal = () => {
    setOrderingEmployees(rows.map((r) => r.employee));
    setOrderModalOpen(true);
  };

  const moveOrderItem = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= orderingEmployees.length || fromIdx === toIdx) return;
    setOrderingEmployees((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      if (moved) next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const handleSaveOrder = async () => {
    if (orderingEmployees.length === 0) return;
    try {
      setSavingOrder(true);
      const orderedIds = orderingEmployees.map((e) => e._id);
      await PayrollService.updateEmployeeAttendanceOrder(orderedIds);
      setRows((prev) => {
        const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
        return [...prev].sort(
          (a, b) => (orderMap.get(a.employee._id) ?? 999999) - (orderMap.get(b.employee._id) ?? 999999),
        );
      });
      toast.success('Employee order saved! This order will be used for daily attendance.');
      setOrderModalOpen(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save employee order');
    } finally {
      setSavingOrder(false);
    }
  };

  return (
    <div className={`space-y-6 ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
      {/* Page Title & Date Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
              <CalendarCheck className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
              <span>Daily Attendance Sheet</span>
            </h2>
            {isSavedBefore && (
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                isLight
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
              }`}>
                <CheckCircle2 className="w-3.5 h-3.5" />
                Saved
              </span>
            )}
          </div>
          <p className={`text-xs sm:text-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Record staff attendance (Day D / Night N), Karigar machine counts, daily Upad advances, and automatic earnings.
          </p>
        </div>

        {/* Date and Action Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className={`flex items-center gap-2 rounded-xl px-3 py-1.5 border ${
            isLight ? 'bg-white border-[#D8CEC3]' : 'bg-slate-900 border-slate-800'
          }`}>
            <Calendar className={`w-4 h-4 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className={`bg-transparent text-sm focus:outline-none cursor-pointer ${
                isLight ? 'text-[#30251F]' : 'text-slate-200'
              }`}
            />
          </div>

          <button
            type="button"
            onClick={openOrderModal}
            disabled={loading || rows.length < 2}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm border transition-colors disabled:opacity-50 shrink-0 cursor-pointer ${
              isLight
                ? 'bg-white hover:bg-[#FAF8F5] text-[#49372B] border-[#D8CEC3]'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
            }`}
          >
            <ArrowUpDown className="w-4 h-4" />
            <span>Order Employees</span>
          </button>

          <button
            type="button"
            onClick={() => handleSaveSheet()}
            disabled={saving || loading || displayedRows.length === 0}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all duration-150 disabled:opacity-50 shrink-0 cursor-pointer ${
              isLight
                ? 'bg-[#49372B] hover:bg-[#30251F] text-white shadow-sm'
                : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-600/20'
            }`}
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>
              {isSavedBefore
                ? `Update Sheet (${displayedRows.length})`
                : `Save Sheet (${displayedRows.length})`}
            </span>
          </button>
        </div>
      </div>

      {/* Live Summary KPI Cards (Calculated on current displayed / selected employees) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <div className={`rounded-xl p-3 border shadow-sm ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>Marking Staff</p>
          <p className={`text-xl font-bold mt-1 ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{summary.eligible}</p>
        </div>
        <div className={`rounded-xl p-3 border shadow-sm ${
          isLight ? 'bg-emerald-50/50 border-emerald-200' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${isLight ? 'text-emerald-800' : 'text-emerald-400'}`}>Day (D)</p>
          <p className={`text-xl font-bold mt-1 ${isLight ? 'text-emerald-800' : 'text-emerald-400'}`}>{summary.dayCount}</p>
        </div>
        <div className={`rounded-xl p-3 border shadow-sm ${
          isLight ? 'bg-indigo-50/50 border-indigo-200' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${isLight ? 'text-indigo-900' : 'text-indigo-400'}`}>Night (N)</p>
          <p className={`text-xl font-bold mt-1 ${isLight ? 'text-indigo-900' : 'text-indigo-400'}`}>{summary.nightCount}</p>
        </div>
        <div className={`rounded-xl p-3 border shadow-sm ${
          isLight ? 'bg-amber-50/50 border-amber-200' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${isLight ? 'text-amber-800' : 'text-amber-400'}`}>Half-Day</p>
          <p className={`text-xl font-bold mt-1 ${isLight ? 'text-amber-800' : 'text-amber-400'}`}>{summary.halfDay}</p>
        </div>
        <div className={`rounded-xl p-3 border shadow-sm ${
          isLight ? 'bg-rose-50/50 border-rose-200' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${isLight ? 'text-rose-800' : 'text-rose-400'}`}>Absent (A)</p>
          <p className={`text-xl font-bold mt-1 ${isLight ? 'text-rose-800' : 'text-rose-400'}`}>{summary.absent}</p>
        </div>
        <div className={`rounded-xl p-3 border shadow-sm ${
          isLight ? 'bg-amber-50/50 border-amber-200' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${isLight ? 'text-amber-800' : 'text-amber-300'}`}>Total Upad</p>
          <p className={`text-xl font-bold mt-1 ${isLight ? 'text-amber-800' : 'text-amber-400'}`}>₹{summary.totalUpad.toLocaleString('en-IN')}</p>
        </div>
        <div className={`rounded-xl p-3 border shadow-sm col-span-2 sm:col-span-1 ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
        }`}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold ${isLight ? 'text-[#49372B]' : 'text-blue-400'}`}>Est. Gross</p>
          <p className={`text-xl font-bold mt-1 ${isLight ? 'text-[#49372B]' : 'text-blue-400'}`}>₹{summary.totalGross.toLocaleString('en-IN')}</p>
        </div>
      </div>

      {/* Quick Action Bar & Legend */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs px-1 ${
        isLight ? 'text-[#6B5B52]' : 'text-slate-400'
      }`}>
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Legend:</span>
          <span className={`px-2 py-0.5 rounded border font-medium ${
            isLight
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
              : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
          }`}>
            D = Day Shift
          </span>
          <span className={`px-2 py-0.5 rounded border font-medium ${
            isLight
              ? 'bg-indigo-50 text-indigo-900 border-indigo-200'
              : 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20'
          }`}>
            N = Night Shift
          </span>
          <span className={`px-2 py-0.5 rounded border font-medium ${
            isLight
              ? 'bg-amber-50 text-amber-800 border-amber-300'
              : 'bg-amber-500/10 text-amber-300 border-amber-500/20'
          }`}>
            DH = Day Half (0.5x)
          </span>
          <span className={`px-2 py-0.5 rounded border font-medium ${
            isLight
              ? 'bg-purple-50 text-purple-900 border-purple-200'
              : 'bg-purple-500/10 text-purple-300 border-purple-500/20'
          }`}>
            NH = Night Half (0.5x)
          </span>
          <span className={`px-2 py-0.5 rounded border font-medium ${
            isLight
              ? 'bg-rose-50 text-rose-800 border-rose-300'
              : 'bg-rose-500/10 text-rose-300 border-rose-500/20'
          }`}>
            A = Absent
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => handleMarkAll(AttendanceStatus.D)}
            className={`text-xs underline font-semibold cursor-pointer ${
              isLight ? 'text-emerald-800 hover:text-emerald-950' : 'text-emerald-400 hover:text-emerald-300'
            }`}
          >
            Mark all as Day (D)
          </button>
          <span className={isLight ? 'text-[#D8CEC3]' : 'text-slate-700'}>|</span>
          <button
            type="button"
            onClick={() => handleMarkAll(AttendanceStatus.N)}
            className={`text-xs underline font-semibold cursor-pointer ${
              isLight ? 'text-indigo-900 hover:text-indigo-950' : 'text-indigo-400 hover:text-indigo-300'
            }`}
          >
            Mark all as Night (N)
          </button>
        </div>
      </div>

      {/* ── ONLY ONE FILTER: SELECT EMPLOYEES MULTI-SELECT ── */}
      <div
        ref={filterDropdownRef}
        className={`rounded-2xl p-4 shadow-sm space-y-3 relative z-20 border ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Label and Count Display */}
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
              isLight
                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B]'
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
            }`}>
              <Users className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                  Select Employees
                </span>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                    isFilterActive && selectedEmployeeIds.length > 0 && selectedEmployeeIds.length < rows.length
                      ? isLight
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : isLight
                        ? 'bg-[#FAF8F5] text-[#6B5B52] border-[#D8CEC3]'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  {isFilterActive && selectedEmployeeIds.length > 0
                    ? `${selectedEmployeeIds.length} of ${rows.length} Selected`
                    : `All ${rows.length} Eligible Employees Shown`}
                </span>
              </div>
              <p className={`text-[11px] mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
                {isFilterActive && selectedEmployeeIds.length > 0
                  ? `Showing only ${selectedEmployeeIds.length} staff member${selectedEmployeeIds.length > 1 ? 's' : ''} working this shift. Unselected records are preserved.`
                  : 'Showing all eligible employees by default. Search and select specific employees to mark for this shift.'}
              </p>
            </div>
          </div>

          {/* Filter Controls: Select All, Clear Selection, Dropdown Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            {isFilterActive && selectedEmployeeIds.length > 0 && (
              <button
                type="button"
                onClick={handleClearSelection}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-xl transition-colors font-medium cursor-pointer border ${
                  isLight
                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-300'
                    : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border-rose-500/20'
                }`}
                title="Clear selection and display all eligible employees"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear Selection</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSelectAll}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-xl transition-colors font-medium cursor-pointer border ${
                isLight
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/20'
              }`}
              title="Select all eligible employees"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Select All</span>
            </button>

            <button
              type="button"
              onClick={() => setIsFilterDropdownOpen((prev) => !prev)}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                isLight
                  ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B]'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
            >
              <Search className={`w-3.5 h-3.5 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
              <span>{isFilterDropdownOpen ? 'Close Menu' : 'Filter Staff'}</span>
              {isFilterDropdownOpen ? (
                <ChevronUp className={`w-3.5 h-3.5 ${isLight ? 'text-[#49372B]' : 'text-slate-400'}`} />
              ) : (
                <ChevronDown className={`w-3.5 h-3.5 ${isLight ? 'text-[#49372B]' : 'text-slate-400'}`} />
              )}
            </button>
          </div>
        </div>

        {/* Dropdown Search & Multi-Select Checklist */}
        {isFilterDropdownOpen && (
          <div className={`pt-3 border-t space-y-3 ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
            {/* Search Box */}
            <div className="relative">
              <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`} />
              <input
                type="text"
                placeholder="Search employee by name or employee ID (e.g. Ramesh, EMP-001)..."
                value={employeeSearchQuery}
                onChange={(e) => setEmployeeSearchQuery(e.target.value)}
                className={`w-full pl-9 pr-9 py-2 rounded-xl text-xs border focus:outline-none ${
                  isLight
                    ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder-[#8A786E] focus:border-[#49372B]'
                    : 'bg-slate-950 border-slate-700 text-slate-200 placeholder-slate-500 focus:border-emerald-500'
                }`}
                autoFocus
              />
              {employeeSearchQuery && (
                <button
                  type="button"
                  onClick={() => setEmployeeSearchQuery('')}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 ${isLight ? 'text-[#8A786E] hover:text-[#30251F]' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Checklist of Eligible Staff */}
            <div className={`max-h-60 overflow-y-auto space-y-1 pr-1 rounded-xl p-1 border ${
              isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800/80 bg-slate-950/60'
            }`}>
              {filteredEmployeesForDropdown.length === 0 ? (
                <div className={`py-6 text-center text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                  No employees found matching "{employeeSearchQuery}"
                </div>
              ) : (
                filteredEmployeesForDropdown.map((r) => {
                  const isChecked = isFilterActive
                    ? selectedEmployeeIds.includes(r.employee._id)
                    : true;

                  return (
                    <label
                      key={r.employee._id}
                      className={`flex items-center justify-between p-2 rounded-xl text-xs cursor-pointer transition-colors ${
                        isChecked
                          ? isLight
                            ? 'bg-emerald-50/80 border border-emerald-300 text-[#30251F]'
                            : 'bg-emerald-950/30 border border-emerald-500/20 text-slate-200'
                          : isLight
                            ? 'hover:bg-white text-[#6B5B52] border border-transparent'
                            : 'hover:bg-slate-800/50 text-slate-400 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleEmployee(r.employee._id)}
                          className={`w-4 h-4 rounded cursor-pointer shrink-0 ${
                            isLight
                              ? 'border-[#D8CEC3] text-[#49372B] accent-[#49372B]'
                              : 'border-slate-700 bg-slate-900 text-emerald-500 accent-emerald-500'
                          }`}
                        />
                        <div className={`w-6 h-6 rounded-full overflow-hidden flex items-center justify-center font-bold text-[10px] shrink-0 border ${
                          isLight
                            ? 'bg-white border-[#D8CEC3] text-[#49372B]'
                            : 'bg-slate-800 border-slate-700 text-emerald-400'
                        }`}>
                          {r.employee.photo || r.employee.photoUrl ? (
                            <img
                              src={r.employee.photo || r.employee.photoUrl}
                              alt={r.employee.name}
                              onError={(e) => {
                                (e.currentTarget as HTMLElement).style.display = 'none';
                              }}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            r.employee.name.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="truncate">
                          <span className={`font-semibold truncate block ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{r.employee.name}</span>
                          <span className={`font-mono text-[10px] font-bold ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>{r.employee.employeeId}</span>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 border ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#49372B]'
                          : 'bg-slate-800 border-transparent text-slate-300'
                      }`}>
                        {ROLE_DISPLAY_NAMES[r.employee.role] || r.employee.role}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Selected Employees Removable Chips */}
        {isFilterActive && selectedEmployeeIds.length > 0 && (
          <div className={`pt-2 border-t ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800/80'}`}>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className={`text-[11px] font-semibold uppercase tracking-wider ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                Selected Staff Working this Shift ({selectedEmployeeIds.length})
              </span>
              <span className={`text-[11px] ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                Click × on any chip to remove from current view
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
              {selectedEmployeesList.map((emp) => (
                <span
                  key={emp._id}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border ${
                    isLight
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-emerald-950/60 border-emerald-500/30 text-emerald-200'
                  }`}
                >
                  <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{emp.name}</span>
                  <span className={`text-[10px] font-mono font-bold ${isLight ? 'text-emerald-800' : 'text-emerald-400'}`}>({emp.employeeId})</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveEmployee(emp._id)}
                    className={`p-0.5 rounded cursor-pointer ${
                      isLight
                        ? 'text-emerald-800 hover:text-emerald-950 hover:bg-emerald-100'
                        : 'text-emerald-400 hover:text-emerald-100 hover:bg-emerald-800/50'
                    }`}
                    title={`Remove ${emp.name} from selection`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Sheet Table */}
      {loading ? (
        <div className={`flex flex-col items-center justify-center py-20 border rounded-2xl ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/50 border-slate-800'
        }`}>
          <Loader2 className={`w-8 h-8 animate-spin mb-3 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
          <p className={`text-sm ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Loading attendance sheet...</p>
        </div>
      ) : rows.length === 0 ? (
        <div className={`flex flex-col items-center justify-center py-16 border rounded-2xl text-center px-4 ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/50 border-slate-800'
        }`}>
          <Users className={`w-12 h-12 mb-3 ${isLight ? 'text-[#8A786E]' : 'text-slate-600'}`} />
          <h3 className={`text-base font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>No eligible employees found</h3>
          <p className={`text-xs max-w-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
            Check employee joining dates or register staff in the Employees tab first.
          </p>
        </div>
      ) : displayedRows.length === 0 ? (
        <div className={`flex flex-col items-center justify-center py-16 border rounded-2xl text-center px-4 ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/50 border-slate-800'
        }`}>
          <Users className={`w-12 h-12 mb-3 ${isLight ? 'text-[#8A786E]' : 'text-slate-600'}`} />
          <h3 className={`text-base font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>No employees selected for this shift</h3>
          <p className={`text-xs max-w-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
            Choose employees from the filter above, or click below to display all eligible staff.
          </p>
          <button
            type="button"
            onClick={handleClearSelection}
            className={`mt-3 px-4 py-2 text-white rounded-xl text-xs font-semibold cursor-pointer ${
              isLight ? 'bg-[#49372B] hover:bg-[#30251F]' : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            Display All Eligible Staff
          </button>
        </div>
      ) : (
        <div className={`rounded-2xl overflow-hidden shadow-sm border ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
        }`}>
          {/* Mobile Attendance Cards (Visible on mobile screens < md) */}
          <div className={`md:hidden p-3.5 space-y-3.5 divide-y ${
            isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/80'
          }`}>
            {displayedRows.map((row) => {
              const isKarigar = row.employee.role === EmployeeRole.KARIGAR;

              return (
                <div key={row.employee._id} className="pt-3.5 first:pt-0 space-y-3">
                  {/* Employee Info Header */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewEmployee({
                            name: row.employee.name,
                            employeeCode: row.employee.employeeId,
                            role: row.employee.role,
                            photoUrl: row.employee.photo || row.employee.photoUrl,
                          });
                        }}
                        className={`w-10 h-10 rounded-full overflow-hidden flex items-center justify-center font-bold text-xs shrink-0 transition-all cursor-pointer border ${
                          isLight
                            ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B] hover:border-[#49372B]'
                            : 'bg-slate-800 border-slate-700 hover:border-emerald-500 text-emerald-400'
                        }`}
                        title="Click to preview employee photo"
                      >
                        {row.employee.photo || row.employee.photoUrl ? (
                          <img
                            src={row.employee.photo || row.employee.photoUrl}
                            alt={row.employee.name}
                            onError={(e) => {
                              (e.currentTarget as HTMLElement).style.display = 'none';
                            }}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          row.employee.name.slice(0, 2).toUpperCase()
                        )}
                      </button>
                      <div className="min-w-0">
                        <div className={`font-semibold text-sm truncate ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{row.employee.name}</div>
                        <div className={`text-xs font-mono font-bold ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>{row.employee.employeeId}</div>
                      </div>
                    </div>

                    {/* Role & Rate */}
                    <div className="text-right shrink-0">
                      <span className={`inline-block px-2 py-0.5 rounded font-medium text-[11px] border ${
                        isLight ? 'bg-[#FAF8F5] text-[#49372B] border-[#D8CEC3]' : 'bg-slate-800 text-slate-300'
                      }`}>
                        {ROLE_DISPLAY_NAMES[row.employee.role] || row.employee.role}
                      </span>
                      <div className={`text-[10px] mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                        {isKarigar
                          ? `₹${row.employee.salaryConfig.perMachineRate || 0}/mach.`
                          : `₹${row.employee.salaryConfig.dailyRate || 0}/day`}
                      </div>
                    </div>
                  </div>

                  {/* Attendance Status Selector Buttons */}
                  <div className={`flex items-center justify-between gap-1.5 p-1 rounded-xl border ${
                    isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/80 border-slate-800'
                  }`}>
                    <button
                      type="button"
                      onClick={() => handleStatusChange(row.employee._id, AttendanceStatus.D)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all text-center cursor-pointer ${
                        row.status === AttendanceStatus.D
                          ? isLight
                            ? 'bg-emerald-700 text-white shadow-sm ring-2 ring-emerald-600'
                            : 'bg-emerald-500 text-slate-950 ring-2 ring-emerald-400/50 shadow-sm'
                          : isLight
                            ? 'bg-white text-[#6B5B52] hover:text-[#30251F] border border-[#D8CEC3]'
                            : 'bg-transparent text-slate-400 hover:text-slate-200'
                      }`}
                      title="Day Shift Present (D)"
                    >
                      D
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStatusChange(row.employee._id, AttendanceStatus.N)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all text-center cursor-pointer ${
                        row.status === AttendanceStatus.N
                          ? isLight
                            ? 'bg-indigo-800 text-white shadow-sm ring-2 ring-indigo-700'
                            : 'bg-indigo-600 text-white ring-2 ring-indigo-400/50 shadow-sm'
                          : isLight
                            ? 'bg-white text-[#6B5B52] hover:text-[#30251F] border border-[#D8CEC3]'
                            : 'bg-transparent text-slate-400 hover:text-slate-200'
                      }`}
                      title="Night Shift Present (N)"
                    >
                      N
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStatusChange(row.employee._id, AttendanceStatus.DH)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all text-center cursor-pointer ${
                        row.status === AttendanceStatus.DH
                          ? isLight
                            ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-500'
                            : 'bg-amber-500 text-slate-950 ring-2 ring-amber-400/50 shadow-sm'
                          : isLight
                            ? 'bg-white text-[#6B5B52] hover:text-[#30251F] border border-[#D8CEC3]'
                            : 'bg-transparent text-slate-400 hover:text-slate-200'
                      }`}
                      title="Day Half-Day (DH)"
                    >
                      DH
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStatusChange(row.employee._id, AttendanceStatus.NH)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all text-center cursor-pointer ${
                        row.status === AttendanceStatus.NH
                          ? isLight
                            ? 'bg-purple-800 text-white shadow-sm ring-2 ring-purple-700'
                            : 'bg-purple-600 text-white ring-2 ring-purple-400/50 shadow-sm'
                          : isLight
                            ? 'bg-white text-[#6B5B52] hover:text-[#30251F] border border-[#D8CEC3]'
                            : 'bg-transparent text-slate-400 hover:text-slate-200'
                      }`}
                      title="Night Half-Day (NH)"
                    >
                      NH
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStatusChange(row.employee._id, AttendanceStatus.A)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all text-center cursor-pointer ${
                        row.status === AttendanceStatus.A
                          ? isLight
                            ? 'bg-rose-700 text-white shadow-sm ring-2 ring-rose-600'
                            : 'bg-rose-500 text-white ring-2 ring-rose-400/50 shadow-sm'
                          : isLight
                            ? 'bg-white text-[#6B5B52] hover:text-[#30251F] border border-[#D8CEC3]'
                            : 'bg-transparent text-slate-400 hover:text-slate-200'
                      }`}
                      title="Absent (A)"
                    >
                      A
                    </button>
                  </div>

                  {/* Input Fields Grid */}
                  <div className={`grid ${isKarigar ? 'grid-cols-3' : 'grid-cols-2'} gap-2`}>
                    {isKarigar && (
                      <div>
                        <label className={`block text-[10px] uppercase font-semibold mb-1 ${
                          isLight ? 'text-[#49372B]' : 'text-cyan-400'
                        }`}>
                          Looms
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          disabled={row.status === AttendanceStatus.A}
                          value={row.machineCount === 0 ? '' : row.machineCount}
                          placeholder="0"
                          onChange={(e) =>
                            handleMachineCountChange(row.employee._id, parseInt(e.target.value) || 0)
                          }
                          className={`w-full px-2 py-1.5 rounded-lg text-center font-mono text-sm border focus:outline-none disabled:opacity-30 ${
                            isLight
                              ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                              : 'bg-slate-950 border-slate-700 text-cyan-400 focus:border-cyan-500'
                          }`}
                        />
                      </div>
                    )}

                    <div>
                      <label className={`block text-[10px] uppercase font-semibold mb-1 ${
                        isLight ? 'text-amber-800' : 'text-amber-400'
                      }`}>
                        Upad (₹)
                      </label>
                      <div className="relative">
                        <span className={`absolute left-2 top-1.5 text-xs ${isLight ? 'text-[#8A786E]' : 'text-amber-500'}`}>₹</span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={row.upadAmount === 0 ? '' : row.upadAmount}
                          placeholder="0"
                          onChange={(e) =>
                            handleUpadChange(row.employee._id, parseFloat(e.target.value) || 0)
                          }
                          className={`w-full pl-5 pr-2 py-1.5 rounded-lg text-sm font-mono border focus:outline-none ${
                            isLight
                              ? 'bg-white border-[#D8CEC3] text-amber-900 font-bold focus:border-[#49372B]'
                              : 'bg-slate-950 border-slate-700 text-amber-300 focus:border-amber-500'
                          }`}
                        />
                      </div>
                    </div>

                    <div>
                      <label className={`block text-[10px] uppercase font-semibold mb-1 ${
                        isLight ? 'text-[#49372B]' : 'text-blue-400'
                      }`}>
                        Gross (₹)
                      </label>
                      <div className="relative">
                        <span
                          className={`absolute left-2 top-1.5 text-xs font-semibold ${
                            row.isGrossOverridden
                              ? isLight ? 'text-amber-800' : 'text-amber-400'
                              : isLight ? 'text-[#49372B]' : 'text-blue-400'
                          }`}
                        >
                          ₹
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={row.grossEarned === 0 ? '' : row.grossEarned}
                          placeholder="0.00"
                          onChange={(e) => handleGrossEarnedChange(row.employee._id, e.target.value)}
                          className={`w-full pl-5 pr-2 py-1.5 rounded-lg text-sm font-mono focus:outline-none transition-colors border ${
                            row.isGrossOverridden
                              ? isLight
                                ? 'border-amber-400 text-amber-900 font-bold focus:border-amber-500 bg-amber-50/50'
                                : 'border-amber-500/80 text-amber-300 font-bold focus:border-amber-400 bg-amber-950/20'
                              : isLight
                                ? 'border-[#D8CEC3] text-[#30251F] font-bold focus:border-[#49372B] bg-white'
                                : 'border-slate-700 text-blue-300 font-semibold focus:border-blue-500 bg-slate-950'
                          }`}
                        />
                      </div>
                      {row.isGrossOverridden && (
                        <div className="flex items-center justify-end gap-1 mt-0.5">
                          <button
                            type="button"
                            onClick={() => handleResetGross(row.employee._id)}
                            className={`text-[9px] underline transition-colors cursor-pointer ${
                              isLight ? 'text-amber-800 hover:text-rose-700' : 'text-amber-400 hover:text-rose-400'
                            }`}
                          >
                            Reset
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Notes / Shift Log */}
                  <div>
                    <input
                      type="text"
                      placeholder="Optional shift remark..."
                      value={row.notes}
                      onChange={(e) => handleNotesChange(row.employee._id, e.target.value)}
                      className={`w-full px-2.5 py-1.5 rounded-lg text-xs border focus:outline-none ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder:text-[#8A786E] focus:border-[#49372B]'
                          : 'bg-slate-950 border-slate-800 text-slate-300 placeholder:text-slate-600 focus:border-emerald-500'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Attendance Table (Hidden on mobile < md) */}
          <div className="hidden md:block overflow-x-auto">
            <table className={`w-full text-left text-sm ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
              <thead className={`text-xs uppercase tracking-wider border-b ${
                isLight ? 'bg-[#FAF8F5] text-[#92714F] border-[#E6E0D8]' : 'bg-slate-950/80 text-slate-400 border-slate-800'
              }`}>
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Employee</th>
                  <th className="py-3.5 px-4 font-semibold">Role & Scheme</th>
                  <th className="py-3.5 px-4 font-semibold text-center">Status</th>
                  <th className="py-3.5 px-4 font-semibold text-center">Karigar Looms</th>
                  <th className="py-3.5 px-4 font-semibold text-center">Daily Upad (₹)</th>
                  <th className="py-3.5 px-4 font-semibold text-center">Gross Earned (₹)</th>
                  <th className="py-3.5 px-4 font-semibold">Notes / Shift Log</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'}`}>
                {displayedRows.map((row) => {
                  const isKarigar = row.employee.role === EmployeeRole.KARIGAR;

                  return (
                    <tr key={row.employee._id} className={`transition-colors ${isLight ? 'hover:bg-[#FAF8F5]/80' : 'hover:bg-slate-800/30'}`}>
                      {/* Name & ID */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewEmployee({
                                name: row.employee.name,
                                employeeCode: row.employee.employeeId,
                                role: row.employee.role,
                                photoUrl: row.employee.photo || row.employee.photoUrl,
                              });
                            }}
                            className={`w-8 h-8 rounded-full overflow-hidden flex items-center justify-center font-bold text-xs shrink-0 transition-all cursor-pointer border ${
                              isLight
                                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B] hover:border-[#49372B]'
                                : 'bg-slate-800 border-slate-700 hover:border-emerald-500 hover:ring-2 hover:ring-emerald-500/30 text-emerald-400'
                            }`}
                            title="Click to preview employee photo"
                          >
                            {row.employee.photo || row.employee.photoUrl ? (
                              <img
                                src={row.employee.photo || row.employee.photoUrl}
                                alt={row.employee.name}
                                onError={(e) => {
                                  (e.currentTarget as HTMLElement).style.display = 'none';
                                }}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              row.employee.name.slice(0, 2).toUpperCase()
                            )}
                          </button>
                          <div>
                            <div className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{row.employee.name}</div>
                            <div className={`text-xs font-mono font-bold ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>{row.employee.employeeId}</div>
                          </div>
                        </div>
                      </td>

                      {/* Role & Rate */}
                      <td className="py-3 px-4 text-xs">
                        <span className={`inline-block px-2 py-0.5 rounded font-medium mb-1 border ${
                          isLight ? 'bg-[#FAF8F5] text-[#49372B] border-[#D8CEC3]' : 'bg-slate-800 text-slate-300'
                        }`}>
                          {ROLE_DISPLAY_NAMES[row.employee.role] || row.employee.role}
                        </span>
                        <div className={isLight ? 'text-[#6B5B52]' : 'text-slate-400'}>
                          {isKarigar
                            ? `₹${row.employee.salaryConfig.perMachineRate || 0} / machine`
                            : `₹${row.employee.salaryConfig.dailyRate || 0} / day`}
                        </div>
                      </td>

                      {/* Status Badges Selector: D, N, DH, NH, A */}
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1">
                          {/* Day Present Button (D) */}
                          <button
                            type="button"
                            onClick={() => handleStatusChange(row.employee._id, AttendanceStatus.D)}
                            className={`px-2 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              row.status === AttendanceStatus.D
                                ? isLight
                                  ? 'bg-emerald-700 text-white ring-2 ring-emerald-600 shadow-sm'
                                  : 'bg-emerald-500 text-slate-950 ring-2 ring-emerald-400/50 shadow-sm'
                                : isLight
                                  ? 'bg-white text-[#6B5B52] hover:text-[#30251F] border border-[#D8CEC3]'
                                  : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                            }`}
                            title="Day Shift Present (D)"
                          >
                            D
                          </button>

                          {/* Night Present Button (N) */}
                          <button
                            type="button"
                            onClick={() => handleStatusChange(row.employee._id, AttendanceStatus.N)}
                            className={`px-2 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              row.status === AttendanceStatus.N
                                ? isLight
                                  ? 'bg-indigo-800 text-white ring-2 ring-indigo-700 shadow-sm'
                                  : 'bg-indigo-600 text-white ring-2 ring-indigo-400/50 shadow-sm'
                                : isLight
                                  ? 'bg-white text-[#6B5B52] hover:text-[#30251F] border border-[#D8CEC3]'
                                  : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                            }`}
                            title="Night Shift Present (N)"
                          >
                            N
                          </button>

                          {/* Day Half-Day Button (DH) */}
                          <button
                            type="button"
                            onClick={() => handleStatusChange(row.employee._id, AttendanceStatus.DH)}
                            className={`px-2 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              row.status === AttendanceStatus.DH
                                ? isLight
                                  ? 'bg-amber-600 text-white ring-2 ring-amber-500 shadow-sm'
                                  : 'bg-amber-500 text-slate-950 ring-2 ring-amber-400/50 shadow-sm'
                                : isLight
                                  ? 'bg-white text-[#6B5B52] hover:text-[#30251F] border border-[#D8CEC3]'
                                  : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                            }`}
                            title="Day Half-Day (DH)"
                          >
                            DH
                          </button>

                          {/* Night Half-Day Button (NH) */}
                          <button
                            type="button"
                            onClick={() => handleStatusChange(row.employee._id, AttendanceStatus.NH)}
                            className={`px-2 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              row.status === AttendanceStatus.NH
                                ? isLight
                                  ? 'bg-purple-800 text-white ring-2 ring-purple-700 shadow-sm'
                                  : 'bg-purple-600 text-white ring-2 ring-purple-400/50 shadow-sm'
                                : isLight
                                  ? 'bg-white text-[#6B5B52] hover:text-[#30251F] border border-[#D8CEC3]'
                                  : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                            }`}
                            title="Night Half-Day (NH)"
                          >
                            NH
                          </button>

                          {/* Absent Button (A) */}
                          <button
                            type="button"
                            onClick={() => handleStatusChange(row.employee._id, AttendanceStatus.A)}
                            className={`px-2 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              row.status === AttendanceStatus.A
                                ? isLight
                                  ? 'bg-rose-700 text-white ring-2 ring-rose-600 shadow-sm'
                                  : 'bg-rose-500 text-white ring-2 ring-rose-400/50 shadow-sm'
                                : isLight
                                  ? 'bg-white text-[#6B5B52] hover:text-[#30251F] border border-[#D8CEC3]'
                                  : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                            }`}
                            title="Absent (A)"
                          >
                            A
                          </button>
                        </div>
                      </td>

                      {/* Karigar Looms Input */}
                      <td className="py-3 px-4 text-center">
                        {isKarigar ? (
                          <input
                            type="number"
                            min="0"
                            step="1"
                            disabled={row.status === AttendanceStatus.A}
                            value={row.machineCount === 0 ? '' : row.machineCount}
                            placeholder="0"
                            onChange={(e) =>
                              handleMachineCountChange(row.employee._id, parseInt(e.target.value) || 0)
                            }
                            className={`w-20 px-2.5 py-1.5 rounded-lg text-center font-mono text-sm border focus:outline-none disabled:opacity-30 ${
                              isLight
                                ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                                : 'bg-slate-950 border-slate-700 text-cyan-400 focus:border-cyan-500'
                            }`}
                          />
                        ) : (
                          <span className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-600'}`}>—</span>
                        )}
                      </td>

                      {/* Upad Amount Input */}
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center relative">
                          <span className={`absolute left-2 text-xs ${isLight ? 'text-[#8A786E]' : 'text-amber-500'}`}>₹</span>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={row.upadAmount === 0 ? '' : row.upadAmount}
                            placeholder="0"
                            onChange={(e) =>
                              handleUpadChange(row.employee._id, parseFloat(e.target.value) || 0)
                            }
                            className={`w-24 pl-5 pr-2 py-1.5 rounded-lg text-sm font-mono border focus:outline-none ${
                              isLight
                                ? 'bg-white border-[#D8CEC3] text-amber-900 font-bold focus:border-[#49372B]'
                                : 'bg-slate-950 border-slate-700 text-amber-300 focus:border-amber-500'
                            }`}
                          />
                        </div>
                      </td>

                      {/* Gross Earned (Editable) */}
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center relative">
                          <span
                            className={`absolute left-2 text-xs font-semibold ${
                              row.isGrossOverridden
                                ? isLight ? 'text-amber-800' : 'text-amber-400'
                                : isLight ? 'text-[#49372B]' : 'text-blue-400'
                            }`}
                          >
                            ₹
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={row.grossEarned === 0 ? '' : row.grossEarned}
                            placeholder="0.00"
                            onChange={(e) => handleGrossEarnedChange(row.employee._id, e.target.value)}
                            className={`w-28 pl-5 pr-2 py-1.5 rounded-lg text-sm font-mono focus:outline-none transition-colors border ${
                              row.isGrossOverridden
                                ? isLight
                                  ? 'border-amber-400 text-amber-900 font-bold focus:border-amber-500 bg-amber-50/50'
                                  : 'border-amber-500/80 text-amber-300 font-bold focus:border-amber-400 bg-amber-950/20'
                                : isLight
                                  ? 'border-[#D8CEC3] text-[#30251F] font-bold focus:border-[#49372B] bg-white'
                                  : 'border-slate-700 text-blue-300 font-semibold focus:border-blue-500 bg-slate-950'
                            }`}
                          />
                        </div>
                        {row.isGrossOverridden ? (
                          <div className="flex items-center justify-center gap-1.5 mt-1">
                            <span className={`text-[10px] font-semibold uppercase tracking-wider ${
                              isLight ? 'text-amber-800' : 'text-amber-400'
                            }`}>
                              Overridden
                            </span>
                            <span className={isLight ? 'text-[#D8CEC3]' : 'text-slate-600'}>•</span>
                            <button
                              type="button"
                              onClick={() => handleResetGross(row.employee._id)}
                              className={`text-[10px] underline transition-colors cursor-pointer ${
                                isLight ? 'text-amber-800 hover:text-rose-700' : 'text-slate-400 hover:text-rose-400'
                              }`}
                              title="Reset to automatically calculated gross"
                            >
                              Reset
                            </button>
                          </div>
                        ) : (
                          <div className={`text-[10px] mt-1 ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                            {row.status === AttendanceStatus.DH || row.status === AttendanceStatus.NH
                              ? 'Half day (50%)'
                              : row.status === AttendanceStatus.A
                              ? 'Absent (₹0)'
                              : 'Auto'}
                          </div>
                        )}
                      </td>

                      {/* Notes / Shift Log */}
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          placeholder="Optional remark..."
                          value={row.notes}
                          onChange={(e) => handleNotesChange(row.employee._id, e.target.value)}
                          className={`w-full px-2.5 py-1.5 rounded-lg text-xs border focus:outline-none ${
                            isLight
                              ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder:text-[#8A786E] focus:border-[#49372B]'
                              : 'bg-slate-950 border-slate-700/80 text-slate-300 placeholder:text-slate-600 focus:border-emerald-500'
                          }`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Bottom Sheet Remarks & Save */}
          <div className={`p-4 border-t flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/80 border-slate-800'
          }`}>
            <div className="flex-1 max-w-xl">
              <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                Shift Log / General Sheet Remarks
              </label>
              <input
                type="text"
                placeholder="e.g. Generator run for 2 hours, maintenance done on Loom 4..."
                value={sheetNotes}
                onChange={(e) => handleSheetNotesChange(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl text-xs border focus:outline-none ${
                  isLight
                    ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder:text-[#8A786E] focus:border-[#49372B]'
                    : 'bg-slate-900 border-slate-700 text-slate-200 focus:border-emerald-500'
                }`}
              />
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleSaveSheet()}
                disabled={saving || loading || displayedRows.length === 0}
                className={`inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-sm transition-all duration-150 disabled:opacity-50 cursor-pointer ${
                  isLight
                    ? 'bg-[#49372B] hover:bg-[#30251F] text-white shadow-sm'
                    : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-600/20'
                }`}
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>
                  {isSavedBefore
                    ? `Update Attendance Sheet (${displayedRows.length})`
                    : `Save Attendance Sheet (${displayedRows.length})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Employee Photo Preview Modal */}
      <EmployeePhotoPreviewModal
        isOpen={Boolean(previewEmployee)}
        onClose={() => setPreviewEmployee(null)}
        employee={previewEmployee}
      />

      {/* ── CUSTOM EMPLOYEE ORDER MODAL ─────────────────────────────────────── */}
      {orderModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => !savingOrder && setOrderModalOpen(false)}
        >
          <div
            className={`border rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden ${
              isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-slate-100'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`flex items-center justify-between px-5 py-4 border-b ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
            }`}>
              <div>
                <h3 className={`text-sm font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                  <ArrowUpDown className={`w-4 h-4 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
                  <span>Order Employees for Daily Attendance</span>
                </h3>
                <p className={`text-[11px] mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                  Drag rows or use arrows to set the permanent display order.
                </p>
              </div>
              <button
                type="button"
                disabled={savingOrder}
                onClick={() => setOrderModalOpen(false)}
                className={`p-1 rounded-lg ${isLight ? 'text-[#6B5B52] hover:bg-[#EFECE6]' : 'text-slate-400 hover:bg-slate-800'}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 max-h-[60vh] overflow-y-auto space-y-2">
              {orderingEmployees.map((emp, idx) => (
                <div
                  key={emp._id}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null && dragIndex !== idx) {
                      moveOrderItem(dragIndex, idx);
                    }
                    setDragIndex(null);
                  }}
                  onDragEnd={() => setDragIndex(null)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-colors ${
                    dragIndex === idx
                      ? isLight
                        ? 'bg-[#F5EBE1] border-[#92714F]'
                        : 'bg-emerald-500/15 border-emerald-500'
                      : isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8] hover:border-[#D8CEC3]'
                        : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <GripVertical className={`w-4 h-4 shrink-0 cursor-grab ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`} />
                    <span className={`text-xs font-mono font-bold w-6 text-center shrink-0 ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{emp.name}</div>
                      <div className={`text-[10px] font-mono ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                        {emp.employeeId} • {ROLE_DISPLAY_NAMES[emp.role] || emp.role}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0 || savingOrder}
                      onClick={() => moveOrderItem(idx, idx - 1)}
                      className={`p-1.5 rounded-lg border disabled:opacity-30 cursor-pointer ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#49372B] hover:bg-[#F2EFEB]'
                          : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                      }`}
                      title="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === orderingEmployees.length - 1 || savingOrder}
                      onClick={() => moveOrderItem(idx, idx + 1)}
                      className={`p-1.5 rounded-lg border disabled:opacity-30 cursor-pointer ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#49372B] hover:bg-[#F2EFEB]'
                          : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                      }`}
                      title="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className={`flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
            }`}>
              <button
                type="button"
                disabled={savingOrder}
                onClick={() =>
                  setOrderingEmployees((prev) =>
                    [...prev].sort((a, b) => a.employeeId.localeCompare(b.employeeId)),
                  )
                }
                className={`px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                  isLight
                    ? 'bg-white border-[#D8CEC3] text-[#6B5B52] hover:bg-[#F2EFEB]'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Reset by ID
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingOrder}
                  onClick={() => setOrderModalOpen(false)}
                  className={`px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    isLight
                      ? 'bg-white border-[#D8CEC3] text-[#6B5B52] hover:bg-[#F2EFEB]'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingOrder}
                  onClick={handleSaveOrder}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50 ${
                    isLight
                      ? 'bg-[#49372B] hover:bg-[#30251F]'
                      : 'bg-emerald-600 hover:bg-emerald-500'
                  }`}
                >
                  {savingOrder ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Save Order</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unsaved Changes Confirmation Dialog */}
      {showUnsavedConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className={`rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-white'
          }`}>
            <div className={`flex items-center gap-3 ${isLight ? 'text-amber-800' : 'text-amber-400'}`}>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                isLight ? 'bg-amber-50 border-amber-300' : 'bg-amber-500/10 border-amber-500/20'
              }`}>
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className={`text-base font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Unsaved Attendance Changes</h3>
                <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                  {selectedDate}
                </p>
              </div>
            </div>

            <p className={`text-xs leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>
              You have unsaved changes on the current attendance sheet. Would you like to save your
              changes for the {displayedRows.length} employee(s) before switching, discard them, or stay
              on this sheet?
            </p>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                onClick={handleSaveAndSwitch}
                disabled={saving}
                className={`flex-1 px-4 py-2.5 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                  isLight
                    ? 'bg-[#49372B] hover:bg-[#30251F] shadow-sm'
                    : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-md shadow-emerald-600/20'
                }`}
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save & Switch</span>
              </button>
              <button
                type="button"
                onClick={handleDiscardAndSwitch}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors border ${
                  isLight
                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-300'
                    : 'bg-slate-800 hover:bg-slate-700 text-rose-300 border-transparent'
                }`}
              >
                Discard & Switch
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowUnsavedConfirm(false);
                  setPendingDate(null);
                }}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors border ${
                  isLight
                    ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B]'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-transparent'
                }`}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
