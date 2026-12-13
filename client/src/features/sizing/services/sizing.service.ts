import apiClient from '@/lib/axios';
import type {
  SizingParty,
  SizingOrder,
  SizingPipePickup,
  SizingDelivery,
  PipeMovementLedgerEntry,
  PipeStatusResult,
  ActivePipesSummary,
  SizingDashboardStats,
} from '../types/sizing.types';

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

export const SizingService = {
  // ── Parties ─────────────────────────────────────────────────────────────────
  async getParties(params?: { search?: string; isActive?: boolean | string }): Promise<SizingParty[]> {
    const res = await apiClient.get<any>('/sizing/parties', { params });
    const d = res.data?.data;
    if (Array.isArray(d)) return d;
    if (d && Array.isArray(d.parties)) return d.parties;
    return [];
  },

  async getPartyById(id: string): Promise<SizingParty & { orders: SizingOrder[]; pipesCurrentlyWithParty: number; beamsPendingDelivery: number }> {
    const res = await apiClient.get<ApiResponse<any>>(`/sizing/parties/${id}`);
    return res.data.data;
  },

  async createParty(data: Partial<SizingParty>): Promise<SizingParty> {
    const res = await apiClient.post<ApiResponse<SizingParty>>('/sizing/parties', data);
    return res.data.data;
  },

  async updateParty(id: string, data: Partial<SizingParty>): Promise<SizingParty> {
    const res = await apiClient.patch<ApiResponse<SizingParty>>(`/sizing/parties/${id}`, data);
    return res.data.data;
  },

  async deleteParty(id: string): Promise<{ deleted: boolean; deactivated?: boolean }> {
    const res = await apiClient.delete<ApiResponse<{ deleted: boolean; deactivated?: boolean }>>(`/sizing/parties/${id}`);
    return res.data.data;
  },

  // ── Orders ──────────────────────────────────────────────────────────────────
  async getNextOrderNumber(): Promise<string> {
    const res = await apiClient.get<ApiResponse<{ orderNumber: string }>>('/sizing/orders/next-number');
    return res.data.data.orderNumber;
  },

  async createOrder(data: {
    partyId: string;
    orderDate?: string;
    gstNumber?: string;
    itemName: string;
    pipeSize: string;
    ends: number;
    width: string;
    numberOfBeams: number;
    lengthMeters: number;
    rate: number;
    remarks?: string;
    originalMessage?: string;
  }): Promise<SizingOrder> {
    const res = await apiClient.post<ApiResponse<SizingOrder>>('/sizing/orders', data);
    return res.data.data;
  },

  async getOrders(params?: {
    partyId?: string;
    status?: string;
    itemName?: string;
    fromDate?: string;
    toDate?: string;
    pendingDelivery?: string;
    pendingPickup?: string;
    search?: string;
  }): Promise<SizingOrder[]> {
    const res = await apiClient.get<any>('/sizing/orders', { params });
    const d = res.data?.data;
    if (Array.isArray(d)) return d;
    if (d && Array.isArray(d.orders)) return d.orders;
    return [];
  },

  async getOrderById(id: string): Promise<SizingOrder & {
    pickups: SizingPipePickup[];
    deliveries: SizingDelivery[];
    pipeMovements: PipeMovementLedgerEntry[];
    currentlyIssuedPipes: string[];
    timeline: Array<{
      date: string;
      type: 'ORDER_CREATED' | 'PICKUP' | 'DELIVERY';
      description: string;
      details: any;
    }>;
  }> {
    const res = await apiClient.get<ApiResponse<any>>(`/sizing/orders/${id}`);
    return res.data.data;
  },

  async updateOrder(id: string, data: Partial<SizingOrder>): Promise<SizingOrder> {
    const res = await apiClient.patch<ApiResponse<SizingOrder>>(`/sizing/orders/${id}`, data);
    return res.data.data;
  },

  async getOutstandingPipesForOrder(orderId: string): Promise<string[]> {
    const res = await apiClient.get<ApiResponse<{ outstandingPipes: string[] }>>(`/sizing/orders/${orderId}/outstanding-pipes`);
    return res.data?.data?.outstandingPipes || [];
  },

  // ── Pickups ─────────────────────────────────────────────────────────────────
  async createPickup(data: {
    orderId: string;
    pickupDate: string;
    challanNumber: string;
    tempoNumber: string;
    pipeNumbers: string[];
    remarks?: string;
    allowOverIssue?: boolean;
  }): Promise<SizingPipePickup> {
    const res = await apiClient.post<ApiResponse<SizingPipePickup>>('/sizing/pickups', data);
    return res.data.data;
  },

  async updatePickup(
    id: string,
    data: {
      pickupDate?: string;
      challanNumber?: string;
      tempoNumber?: string;
      pipeNumbers?: string[];
      remarks?: string;
      allowOverIssue?: boolean;
    },
  ): Promise<SizingPipePickup> {
    const res = await apiClient.patch<ApiResponse<SizingPipePickup>>(`/sizing/pickups/${id}`, data);
    return res.data.data;
  },

  async getPickups(params?: {
    orderId?: string;
    partyId?: string;
    pipeNumber?: string;
    search?: string;
  }): Promise<SizingPipePickup[]> {
    const res = await apiClient.get<any>('/sizing/pickups', { params });
    const d = res.data?.data;
    if (Array.isArray(d)) return d;
    if (d && Array.isArray(d.pickups)) return d.pickups;
    return [];
  },

  // ── Deliveries ──────────────────────────────────────────────────────────────
  async createDelivery(data: {
    orderId: string;
    deliveryDate: string;
    deliveryChallanNumber: string;
    tempoNumber: string;
    numberOfBeamsDelivered: number;
    pipeNumbersReturned?: string[];
    lengthReceivedMeters?: number;
    remarks?: string;
    allowOverDelivery?: boolean;
  }): Promise<SizingDelivery> {
    const res = await apiClient.post<ApiResponse<SizingDelivery>>('/sizing/deliveries', data);
    return res.data.data;
  },

  async updateDelivery(
    id: string,
    data: {
      deliveryDate?: string;
      deliveryChallanNumber?: string;
      tempoNumber?: string;
      numberOfBeamsDelivered?: number;
      pipeNumbersReturned?: string[];
      lengthReceivedMeters?: number;
      remarks?: string;
      allowOverDelivery?: boolean;
    },
  ): Promise<SizingDelivery> {
    const res = await apiClient.patch<ApiResponse<SizingDelivery>>(`/sizing/deliveries/${id}`, data);
    return res.data.data;
  },

  async getDeliveries(params?: {
    orderId?: string;
    partyId?: string;
    pipeNumber?: string;
    search?: string;
  }): Promise<SizingDelivery[]> {
    const res = await apiClient.get<any>('/sizing/deliveries', { params });
    const d = res.data?.data;
    if (Array.isArray(d)) return d;
    if (d && Array.isArray(d.deliveries)) return d.deliveries;
    return [];
  },

  // ── Pipe Ledger & Balances ──────────────────────────────────────────────────
  async getPipeMovements(params?: {
    pipeNumber?: string;
    partyId?: string;
    orderId?: string;
    movementType?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<PipeMovementLedgerEntry[]> {
    const res = await apiClient.get<any>('/sizing/pipe-ledger', { params });
    const d = res.data?.data;
    if (Array.isArray(d)) return d;
    if (d && Array.isArray(d.movements)) return d.movements;
    return [];
  },

  async getPipeStatus(pipeNumber: string): Promise<PipeStatusResult> {
    const res = await apiClient.get<ApiResponse<PipeStatusResult>>(`/sizing/pipe-status/${encodeURIComponent(pipeNumber)}`);
    return res.data.data;
  },

  async getActivePipesSummary(partyId?: string): Promise<ActivePipesSummary> {
    const res = await apiClient.get<ApiResponse<ActivePipesSummary>>('/sizing/active-pipes', {
      params: partyId ? { partyId } : undefined,
    });
    return res.data.data;
  },

  // ── Dashboard ───────────────────────────────────────────────────────────────
  async getDashboardStats(partyId?: string): Promise<SizingDashboardStats> {
    const res = await apiClient.get<ApiResponse<SizingDashboardStats>>('/sizing/dashboard', {
      params: partyId ? { partyId } : undefined,
    });
    return res.data.data;
  },
};
