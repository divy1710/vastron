import apiClient from '@/lib/axios';
import type {
  TFOParty,
  TFODelivery,
  TFOReceipt,
  TFOEmptyRollTransaction,
  TFORollBalance,
  TFODashboardStats,
  TFOStockBalances,
} from '../types/tfo.types';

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

export const TfoService = {
  // ── Parties ─────────────────────────────────────────────────────────────────
  async getParties(params?: { search?: string; activeOnly?: boolean }): Promise<TFOParty[]> {
    const res = await apiClient.get<ApiResponse<TFOParty[]>>('/tfo/parties', { params });
    return res.data.data;
  },

  async getPartyById(id: string): Promise<TFOParty> {
    const res = await apiClient.get<ApiResponse<TFOParty>>(`/tfo/parties/${id}`);
    return res.data.data;
  },

  async getPartyHistory(id: string): Promise<any> {
    const res = await apiClient.get<ApiResponse<any>>(`/tfo/parties/${id}/history`);
    return res.data.data;
  },

  async createParty(data: Partial<TFOParty>): Promise<TFOParty> {
    const res = await apiClient.post<ApiResponse<TFOParty>>('/tfo/parties', data);
    return res.data.data;
  },

  async updateParty(id: string, data: Partial<TFOParty>): Promise<TFOParty> {
    const res = await apiClient.patch<ApiResponse<TFOParty>>(`/tfo/parties/${id}`, data);
    return res.data.data;
  },

  async deleteParty(id: string): Promise<void> {
    await apiClient.delete(`/tfo/parties/${id}`);
  },

  // ── Deliveries ──────────────────────────────────────────────────────────────
  async getDeliveries(params?: {
    partyId?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: TFODelivery[]; pagination?: any }> {
    const res = await apiClient.get<ApiResponse<TFODelivery[]>>('/tfo/deliveries', { params });
    return {
      items: res.data.data,
      pagination: res.data.pagination,
    };
  },

  async getDeliveryById(id: string): Promise<TFODelivery> {
    const res = await apiClient.get<ApiResponse<TFODelivery>>(`/tfo/deliveries/${id}`);
    return res.data.data;
  },

  async createDelivery(data: any): Promise<TFODelivery> {
    const res = await apiClient.post<ApiResponse<TFODelivery>>('/tfo/deliveries', data);
    return res.data.data;
  },

  async updateDelivery(id: string, data: any): Promise<TFODelivery> {
    const res = await apiClient.patch<ApiResponse<TFODelivery>>(`/tfo/deliveries/${id}`, data);
    return res.data.data;
  },

  async deleteDelivery(id: string, reason: string): Promise<void> {
    await apiClient.delete(`/tfo/deliveries/${id}`, { data: { reason } });
  },

  // ── Receipts ────────────────────────────────────────────────────────────────
  async getReceipts(params?: {
    partyId?: string;
    deliveryId?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: TFOReceipt[]; pagination?: any }> {
    const res = await apiClient.get<ApiResponse<TFOReceipt[]>>('/tfo/receipts', { params });
    return {
      items: res.data.data,
      pagination: res.data.pagination,
    };
  },

  async getReceiptById(id: string): Promise<TFOReceipt> {
    const res = await apiClient.get<ApiResponse<TFOReceipt>>(`/tfo/receipts/${id}`);
    return res.data.data;
  },

  async createReceipt(data: any): Promise<TFOReceipt> {
    const res = await apiClient.post<ApiResponse<TFOReceipt>>('/tfo/receipts', data);
    return res.data.data;
  },

  async updateReceipt(id: string, data: any): Promise<TFOReceipt> {
    const res = await apiClient.patch<ApiResponse<TFOReceipt>>(`/tfo/receipts/${id}`, data);
    return res.data.data;
  },

  async deleteReceipt(id: string, reason: string): Promise<void> {
    await apiClient.delete(`/tfo/receipts/${id}`, { data: { reason } });
  },

  // ── Roll Management (TFO-Owned Rolls) ──────────────────────────────────────
  async consumeFilledRolls(data: {
    partyId: string;
    date: string;
    quantity: number;
    machineNumber?: string;
    remarks?: string;
  }): Promise<TFOEmptyRollTransaction> {
    const res = await apiClient.post<ApiResponse<TFOEmptyRollTransaction>>(
      '/tfo/rolls/consume',
      data,
    );
    return res.data.data;
  },

  async returnEmptyRolls(data: {
    partyId: string;
    date: string;
    quantity: number;
    deliveryId?: string;
    receiptId?: string;
    remarks?: string;
  }): Promise<TFOEmptyRollTransaction> {
    const res = await apiClient.post<ApiResponse<TFOEmptyRollTransaction>>(
      '/tfo/rolls/return',
      data,
    );
    return res.data.data;
  },

  async adjustRolls(data: {
    partyId: string;
    date: string;
    rollType: 'FILLED' | 'EMPTY';
    quantity: number;
    reason: string;
    remarks?: string;
  }): Promise<TFOEmptyRollTransaction> {
    const res = await apiClient.post<ApiResponse<TFOEmptyRollTransaction>>(
      '/tfo/rolls/adjust',
      data,
    );
    return res.data.data;
  },

  async getPartyRollBalance(partyId: string): Promise<TFORollBalance> {
    const res = await apiClient.get<ApiResponse<TFORollBalance>>(
      `/tfo/rolls/balance/${partyId}`,
    );
    return res.data.data;
  },

  // ── Empty Rolls (Generic / Backwards Compatible) ───────────────────────────
  async getEmptyRolls(params?: {
    partyId?: string;
    type?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: TFOEmptyRollTransaction[]; pagination?: any }> {
    const res = await apiClient.get<ApiResponse<TFOEmptyRollTransaction[]>>('/tfo/empty-rolls', {
      params,
    });
    return {
      items: res.data.data,
      pagination: res.data.pagination,
    };
  },

  async createEmptyRoll(data: any): Promise<TFOEmptyRollTransaction> {
    const res = await apiClient.post<ApiResponse<TFOEmptyRollTransaction>>('/tfo/empty-rolls', data);
    return res.data.data;
  },

  async deleteEmptyRoll(id: string, reason: string): Promise<void> {
    await apiClient.delete(`/tfo/empty-rolls/${id}`, { data: { reason } });
  },

  // ── Dashboard, Balances & Audit Logs ────────────────────────────────────────
  async getDashboardStats(params?: {
    partyId?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<TFODashboardStats> {
    const res = await apiClient.get<ApiResponse<TFODashboardStats>>('/tfo/dashboard', { params });
    return res.data.data;
  },

  async getStockBalances(partyId?: string): Promise<TFOStockBalances> {
    const res = await apiClient.get<ApiResponse<TFOStockBalances>>('/tfo/balances', {
      params: partyId ? { partyId } : undefined,
    });
    return res.data.data;
  },

  async adjustDeliveryStock(data: {
    deliveryId: string;
    itemIndex: number;
    adjustmentType: 'DEDUCT' | 'ADD';
    weightKg: number;
    reasonCategory: string;
    reasonDetails?: string;
    remarks?: string;
  }): Promise<TFODelivery> {
    const res = await apiClient.post<ApiResponse<TFODelivery>>('/tfo/balances/adjust', data);
    return res.data.data;
  },

  async getAuditLogs(params?: { entityType?: string; entityId?: string }): Promise<any[]> {
    const res = await apiClient.get<ApiResponse<any[]>>('/tfo/audit-logs', { params });
    return res.data.data;
  },
};

