import apiClient from '@/lib/axios';
import { PayrollShift } from '../types/payroll.types';
import type {
  Employee,
  CreateEmployeeInput,
  UpdateEmployeeInput,
  DeactivateEmployeeInput,
  AttendanceSheetResponse,
  AttendanceHistoryRecord,
  IndividualAttendanceReport,
  AdvanceRecord,
  CreateAdvanceInput,
  SalaryReportResponse,
  PayrollSettings,
  EmployeeRole,
  EmploymentStatus,
  AttendanceStatus,
  AttendanceEntryItem,
} from '../types/payroll.types';

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const PayrollService = {
  // ── Employee APIs ──────────────────────────────────────────────────────────

  async getEmployees(params?: {
    search?: string;
    role?: EmployeeRole;
    employmentStatus?: EmploymentStatus;
    page?: number;
    limit?: number;
  }): Promise<{ items: Employee[]; total: number; page: number; limit: number; totalPages: number }> {
    const res = await apiClient.get<ApiResponse<Employee[]>>('/payroll/employees', { params });
    return {
      items: res.data.data,
      total: res.data.pagination?.total || res.data.data.length,
      page: res.data.pagination?.page || 1,
      limit: res.data.pagination?.limit || 50,
      totalPages: res.data.pagination?.totalPages || 1,
    };
  },

  async getEmployeeById(id: string): Promise<Employee> {
    const res = await apiClient.get<ApiResponse<Employee>>(`/payroll/employees/${id}`);
    return res.data.data;
  },

  async uploadEmployeePhoto(
    file: File,
    employeeId?: string
  ): Promise<{ url: string; photoUrl: string; photoPublicId?: string; employee?: Employee }> {
    const formData = new FormData();
    formData.append('photo', file);
    const endpoint = employeeId
      ? `/payroll/employees/${employeeId}/photo`
      : '/payroll/employees/upload-photo';
    const res = await apiClient.post<
      ApiResponse<{ url: string; photoUrl: string; photoPublicId?: string; employee?: Employee }>
    >(endpoint, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data.data;
  },

  async createEmployee(data: CreateEmployeeInput): Promise<Employee> {
    const res = await apiClient.post<ApiResponse<Employee>>('/payroll/employees', data);
    return res.data.data;
  },

  async updateEmployee(id: string, data: UpdateEmployeeInput): Promise<Employee> {
    const res = await apiClient.put<ApiResponse<Employee>>(`/payroll/employees/${id}`, data);
    return res.data.data;
  },

  async deactivateEmployee(id: string, data: DeactivateEmployeeInput): Promise<Employee> {
    const res = await apiClient.post<ApiResponse<Employee>>(`/payroll/employees/${id}/deactivate`, data);
    return res.data.data;
  },

  async reactivateEmployee(id: string): Promise<Employee> {
    const res = await apiClient.post<ApiResponse<Employee>>(`/payroll/employees/${id}/reactivate`);
    return res.data.data;
  },

  async deleteEmployee(id: string): Promise<void> {
    await apiClient.delete(`/payroll/employees/${id}`);
  },

  // ── Attendance APIs ────────────────────────────────────────────────────────

  async getEligibleEmployees(date?: string): Promise<Employee[]> {
    const res = await apiClient.get<ApiResponse<Employee[]>>('/payroll/attendance/eligible', {
      params: date ? { date } : undefined,
    });
    return res.data.data;
  },

  async updateEmployeeAttendanceOrder(orderedEmployeeIds: string[]): Promise<{ updatedCount: number }> {
    const res = await apiClient.put<ApiResponse<{ updatedCount: number }>>(
      '/payroll/attendance/employee-order',
      { orderedEmployeeIds },
    );
    return res.data.data;
  },

  async getAttendanceSheet(date: string, shift?: PayrollShift): Promise<AttendanceSheetResponse | null> {
    const res = await apiClient.get<ApiResponse<AttendanceSheetResponse | null>>('/payroll/attendance/sheet', {
      params: shift ? { date, shift } : { date },
    });
    return res.data.data;
  },

  async saveAttendanceSheet(data: {
    attendanceDate: string;
    shift?: PayrollShift;
    entries: AttendanceEntryItem[];
    notes?: string;
  }): Promise<AttendanceSheetResponse> {
    const res = await apiClient.post<ApiResponse<AttendanceSheetResponse>>('/payroll/attendance/sheet', {
      ...data,
      shift: data.shift || PayrollShift.DAY,
    });
    return res.data.data;
  },

  async getAttendanceHistory(params?: {
    startDate?: string;
    endDate?: string;
    employeeId?: string;
    role?: EmployeeRole;
    status?: AttendanceStatus;
    shift?: PayrollShift;
  }): Promise<AttendanceHistoryRecord[]> {
    const res = await apiClient.get<ApiResponse<AttendanceHistoryRecord[]>>('/payroll/attendance/history', {
      params,
    });
    return res.data.data;
  },

  async getIndividualAttendanceReport(params: {
    employeeId: string;
    startDate: string;
    endDate: string;
  }): Promise<IndividualAttendanceReport> {
    const res = await apiClient.get<ApiResponse<IndividualAttendanceReport>>(
      '/payroll/attendance/reports/individual',
      { params },
    );
    return res.data.data;
  },

  // ── Advance / Upad APIs ────────────────────────────────────────────────────

  async getAdvances(params?: {
    employeeId?: string;
    isAllocated?: boolean;
    startDate?: string;
    endDate?: string;
    period?: string;
  }): Promise<AdvanceRecord[]> {
    const res = await apiClient.get<ApiResponse<AdvanceRecord[]>>('/payroll/advances', { params });
    return res.data.data;
  },

  async createAdvance(data: CreateAdvanceInput): Promise<AdvanceRecord> {
    const res = await apiClient.post<ApiResponse<AdvanceRecord>>('/payroll/advances', data);
    return res.data.data;
  },

  async allocateAdvances(advanceIds: string[], period: string): Promise<{ modifiedCount: number }> {
    const res = await apiClient.post<ApiResponse<{ modifiedCount: number }>>('/payroll/advances/allocate', {
      advanceIds,
      period,
    });
    return res.data.data;
  },

  async unallocateAdvance(id: string): Promise<void> {
    await apiClient.post(`/payroll/advances/${id}/unallocate`);
  },

  async deleteAdvance(id: string): Promise<void> {
    await apiClient.delete(`/payroll/advances/${id}`);
  },

  // ── Salary APIs ────────────────────────────────────────────────────────────

  async getSalaryReport(params: {
    period: string; // YYYY-MM
    role?: EmployeeRole;
    employeeId?: string;
  }): Promise<SalaryReportResponse> {
    const res = await apiClient.get<ApiResponse<SalaryReportResponse>>('/payroll/salary/report', { params });
    return res.data.data;
  },

  async setSalaryGrossOverride(data: {
    employeeId: string;
    period: string;
    grossEarned: number;
    notes?: string;
  }): Promise<any> {
    const res = await apiClient.put<ApiResponse<any>>('/payroll/salary/override', data);
    return res.data.data;
  },

  async resetSalaryGrossOverride(data: { employeeId: string; period: string }): Promise<void> {
    await apiClient.post('/payroll/salary/override/reset', data);
  },

  // ── Salary Payment APIs ───────────────────────────────────────────────────

  async recordSalaryPayment(data: {
    employeeId: string;
    period: string;
    paymentDate: string;
    paymentMethod: string;
    amount: number;
    transactionReference?: string;
    chequeNumber?: string;
    notes?: string;
  }): Promise<{
    payment: any;
    totalPaid: number;
    remainingBalance: number;
    paymentStatus: 'UNPAID' | 'PARTIALLY PAID' | 'PAID';
  }> {
    const res = await apiClient.post<ApiResponse<{
      payment: any;
      totalPaid: number;
      remainingBalance: number;
      paymentStatus: 'UNPAID' | 'PARTIALLY PAID' | 'PAID';
    }>>('/payroll/salary/payments', data);
    return res.data.data;
  },

  async getSalaryPayments(employeeId: string, period: string): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/payroll/salary/payments', {
      params: { employeeId, period },
    });
    return res.data.data;
  },

  async deleteSalaryPayment(paymentId: string): Promise<void> {
    await apiClient.delete(`/payroll/salary/payments/${paymentId}`);
  },

  async getCombinedSalarySummary(
    employeeId: string,
    periods: string[],
  ): Promise<{
    employee: { employeeId: string; name: string; employeeCode: string; role: string };
    months: Array<{
      period: string;
      grossSalary: number;
      advanceDeduction: number;
      netPayable: number;
      totalPaid: number;
      remainingBalance: number;
      paymentStatus: 'UNPAID' | 'PARTIALLY PAID' | 'PAID';
    }>;
    totalNetPayable: number;
    totalPaid: number;
    totalRemainingBalance: number;
  }> {
    const res = await apiClient.get<
      ApiResponse<{
        employee: { employeeId: string; name: string; employeeCode: string; role: string };
        months: Array<{
          period: string;
          grossSalary: number;
          advanceDeduction: number;
          netPayable: number;
          totalPaid: number;
          remainingBalance: number;
          paymentStatus: 'UNPAID' | 'PARTIALLY PAID' | 'PAID';
        }>;
        totalNetPayable: number;
        totalPaid: number;
        totalRemainingBalance: number;
      }>
    >('/payroll/salary/combined-summary', {
      params: { employeeId, periods: periods.join(',') },
    });
    return res.data.data;
  },

  async recordCombinedSalaryPayment(data: {
    employeeId: string;
    periods: string[];
    paymentDate: string;
    paymentMethod: string;
    amount: number;
    transactionReference?: string;
    chequeNumber?: string;
    notes?: string;
  }): Promise<{
    payments: any[];
    allocations: Array<{
      period: string;
      allocatedAmount: number;
      remainingBalance: number;
      paymentStatus: string;
    }>;
    totalAllocated: number;
  }> {
    const res = await apiClient.post<
      ApiResponse<{
        payments: any[];
        allocations: Array<{
          period: string;
          allocatedAmount: number;
          remainingBalance: number;
          paymentStatus: string;
        }>;
        totalAllocated: number;
      }>
    >('/payroll/salary/combined-payment', data);
    return res.data.data;
  },

  // ── Settings APIs ──────────────────────────────────────────────────────────

  async getSettings(): Promise<PayrollSettings> {
    const res = await apiClient.get<ApiResponse<PayrollSettings>>('/payroll/settings');
    return res.data.data;
  },

  async updateSettings(data: Partial<PayrollSettings>): Promise<PayrollSettings> {
    const res = await apiClient.put<ApiResponse<PayrollSettings>>('/payroll/settings', data);
    return res.data.data;
  },
};
