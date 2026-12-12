import apiClient from '@/lib/axios';
import type {
  CreateFabricCostingPayload,
  FabricCostingRecord,
  ListFabricCostingsResponse,
} from '../types/fabric-costing.types';

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

export const FabricCostingService = {
  async list(params?: {
    page?: number;
    limit?: number;
    fabricId?: string;
    search?: string;
  }): Promise<ListFabricCostingsResponse> {
    const res = await apiClient.get<ApiResponse<ListFabricCostingsResponse>>(
      '/fabric-costings',
      { params },
    );
    return res.data.data;
  },

  async getById(id: string): Promise<FabricCostingRecord> {
    const res = await apiClient.get<ApiResponse<FabricCostingRecord>>(
      `/fabric-costings/${id}`,
    );
    return res.data.data;
  },

  async create(payload: CreateFabricCostingPayload): Promise<FabricCostingRecord> {
    const res = await apiClient.post<ApiResponse<FabricCostingRecord>>(
      '/fabric-costings',
      payload,
    );
    return res.data.data;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/fabric-costings/${id}`);
  },
};
