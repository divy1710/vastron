import apiClient from '@/lib/axios';
import type {
  GreySoda,
  GreySodaFormPayload,
  GreyPartyOption,
  SodaDeliveryStatus,
} from '../types/grey-delivery.types';

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
}

export const GreyDeliveryService = {
  async getParties(search?: string): Promise<GreyPartyOption[]> {
    const res = await apiClient.get<ApiResponse<GreyPartyOption[]>>('/grey-delivery/parties', {
      params: search ? { search } : undefined,
    });
    return res.data.data || [];
  },

  async createParty(payload: {
    name: string;
    gstin?: string;
    phone?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
    partyType?: 'SUPPLIER' | 'CUSTOMER' | 'BOTH';
  }): Promise<GreyPartyOption> {
    const res = await apiClient.post<ApiResponse<GreyPartyOption>>('/grey-delivery/parties', payload);
    return res.data.data;
  },

  async getBrokers(): Promise<string[]> {
    const res = await apiClient.get<ApiResponse<string[]>>('/grey-delivery/brokers');
    return res.data.data || [];
  },

  async listSodas(params?: {
    search?: string;
    startDate?: string;
    endDate?: string;
    billPartyId?: string;
    deliveryToPartyId?: string;
    brokerName?: string;
    deliveryStatus?: SodaDeliveryStatus;
    sortBy?: 'sodaDate' | 'totalChallanAmount' | 'createdAt';
    sortOrder?: 'asc' | 'desc';
    page?: number;
    limit?: number;
  }): Promise<{
    items: GreySoda[];
    pagination: { total: number; page: number; limit: number; pages: number };
  }> {
    const res = await apiClient.get<ApiResponse<GreySoda[]>>('/grey-delivery/sodas', { params });
    return {
      items: res.data.data || [],
      pagination: res.data.pagination || { total: 0, page: 1, limit: 25, pages: 1 },
    };
  },

  async getSodaById(id: string): Promise<GreySoda> {
    const res = await apiClient.get<ApiResponse<GreySoda>>(`/grey-delivery/sodas/${id}`);
    return res.data.data;
  },

  async createSoda(payload: GreySodaFormPayload): Promise<GreySoda> {
    const res = await apiClient.post<ApiResponse<GreySoda>>('/grey-delivery/sodas', payload);
    return res.data.data;
  },

  async updateSoda(id: string, payload: GreySodaFormPayload): Promise<GreySoda> {
    const res = await apiClient.put<ApiResponse<GreySoda>>(`/grey-delivery/sodas/${id}`, payload);
    return res.data.data;
  },

  async deleteSoda(id: string): Promise<void> {
    await apiClient.delete(`/grey-delivery/sodas/${id}`);
  },

  async updateDeliveryStatus(
    id: string,
    deliveryStatus: SodaDeliveryStatus,
    deliveredChallans?: number,
    deliveredAmount?: number,
  ): Promise<GreySoda> {
    const res = await apiClient.patch<ApiResponse<GreySoda>>(`/grey-delivery/sodas/${id}/status`, {
      deliveryStatus,
      ...(deliveredChallans !== undefined ? { deliveredChallans } : {}),
      ...(deliveredAmount !== undefined ? { deliveredAmount } : {}),
    });
    return res.data.data;
  },
};

