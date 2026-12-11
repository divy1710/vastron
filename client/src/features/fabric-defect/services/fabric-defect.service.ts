import apiClient from '@/lib/axios';
import type {
  InspectionMachineOption,
  DailyFabricDefectReport,
  CreateDefectReportPayload,
  UpdateDefectReportPayload,
  ListDefectReportsParams,
  ListDefectReportsResponse,
} from '../types/fabric-defect.types';

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

export const FabricDefectService = {
  async getInspectionMachines(): Promise<InspectionMachineOption[]> {
    const res = await apiClient.get<ApiResponse<InspectionMachineOption[]>>('/fabric-defects/machines');
    return res.data.data;
  },

  async listReports(params: ListDefectReportsParams = {}): Promise<ListDefectReportsResponse> {
    const res = await apiClient.get<ApiResponse<ListDefectReportsResponse>>('/fabric-defects', {
      params,
    });
    return res.data.data;
  },

  async getReportById(id: string): Promise<DailyFabricDefectReport> {
    const res = await apiClient.get<ApiResponse<DailyFabricDefectReport>>(`/fabric-defects/${id}`);
    return res.data.data;
  },

  async createReport(payload: CreateDefectReportPayload): Promise<DailyFabricDefectReport> {
    const res = await apiClient.post<ApiResponse<DailyFabricDefectReport>>('/fabric-defects', payload);
    return res.data.data;
  },

  async updateReport(id: string, payload: UpdateDefectReportPayload): Promise<DailyFabricDefectReport> {
    const res = await apiClient.patch<ApiResponse<DailyFabricDefectReport>>(`/fabric-defects/${id}`, payload);
    return res.data.data;
  },

  async deleteReport(id: string): Promise<void> {
    await apiClient.delete(`/fabric-defects/${id}`);
  },
};
