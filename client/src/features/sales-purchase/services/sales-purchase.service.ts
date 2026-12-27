import apiClient from '@/lib/axios';
import type {
  TradeParty,
  Invoice,
  Payment,
  OutstandingSummary,
  PartyLedgerResult,
  InvoiceType,
  InvoicePaymentStatus,
  PaymentMode,
  PaymentType,
} from '../types/sales-purchase.types';

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export const SalesPurchaseService = {
  // ── Parties ─────────────────────────────────────────────────────────────────
  async getParties(params?: {
    search?: string;
    partyType?: string;
    isActive?: boolean;
  }): Promise<TradeParty[]> {
    const res = await apiClient.get<ApiResponse<TradeParty[]>>('/sales-purchase/parties', {
      params,
    });
    return res.data.data || [];
  },

  async getPartyById(id: string): Promise<TradeParty> {
    const res = await apiClient.get<ApiResponse<TradeParty>>(`/sales-purchase/parties/${id}`);
    return res.data.data;
  },

  async createParty(data: Partial<TradeParty>): Promise<TradeParty> {
    const res = await apiClient.post<ApiResponse<TradeParty>>('/sales-purchase/parties', data);
    return res.data.data;
  },

  async updateParty(id: string, data: Partial<TradeParty>): Promise<TradeParty> {
    const res = await apiClient.put<ApiResponse<TradeParty>>(
      `/sales-purchase/parties/${id}`,
      data,
    );
    return res.data.data;
  },

  // ── Invoices ────────────────────────────────────────────────────────────────
  async getInvoices(params?: {
    invoiceType?: InvoiceType;
    status?: InvoicePaymentStatus;
    partyId?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    isOverdue?: boolean;
  }): Promise<Invoice[]> {
    const res = await apiClient.get<ApiResponse<Invoice[]>>('/sales-purchase/invoices', {
      params,
    });
    return res.data.data || [];
  },

  async getInvoiceById(id: string): Promise<{ invoice: Invoice; payments: Payment[] }> {
    const res = await apiClient.get<ApiResponse<{ invoice: Invoice; payments: Payment[] }>>(
      `/sales-purchase/invoices/${id}`,
    );
    return res.data.data;
  },

  async saveBill(formData: FormData, id?: string): Promise<Invoice> {
    if (id) {
      const res = await apiClient.put<ApiResponse<Invoice>>(
        `/sales-purchase/invoices/${id}`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        },
      );
      return res.data.data;
    } else {
      const res = await apiClient.post<ApiResponse<Invoice>>(
        '/sales-purchase/invoices',
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        },
      );
      return res.data.data;
    }
  },

  async createInvoice(data: Partial<Invoice>): Promise<Invoice> {
    const res = await apiClient.post<ApiResponse<Invoice>>('/sales-purchase/invoices', data);
    return res.data.data;
  },

  async updateInvoice(id: string, data: Partial<Invoice>): Promise<Invoice> {
    const res = await apiClient.put<ApiResponse<Invoice>>(
      `/sales-purchase/invoices/${id}`,
      data,
    );
    return res.data.data;
  },

  async deleteInvoice(id: string): Promise<boolean> {
    const res = await apiClient.delete<ApiResponse<unknown>>(
      `/sales-purchase/invoices/${id}`,
    );
    return res.data.success;
  },

  async calculateInterest(
    id: string,
    data: { interestRate?: number; graceDays?: number; notes?: string },
  ): Promise<Invoice> {
    const res = await apiClient.post<ApiResponse<Invoice>>(
      `/sales-purchase/invoices/${id}/interest`,
      data,
    );
    return res.data.data;
  },

  // ── Payments ────────────────────────────────────────────────────────────────
  async recordPayment(
    data: {
      invoiceId?: string;
      invoiceIds?: string[];
      paymentDate: string;
      amount?: number;
      paymentMode: PaymentMode;
      bankName?: string;
      transactionRef?: string;
      chequeNumber?: string;
      remarks?: string;
    },
    proofFiles?: File[],
  ): Promise<{ payment: Payment; invoice: Invoice }> {
    const formData = new FormData();
    if (data.invoiceIds && data.invoiceIds.length > 0) {
      formData.append('invoiceIds', JSON.stringify(data.invoiceIds));
      formData.append('invoiceId', data.invoiceIds[0]);
    } else if (data.invoiceId) {
      formData.append('invoiceId', data.invoiceId);
    }
    formData.append('paymentDate', data.paymentDate);
    formData.append('amount', String(data.amount ?? 0));
    formData.append('paymentMode', data.paymentMode);
    if (data.bankName) formData.append('bankName', data.bankName);
    if (data.transactionRef) formData.append('transactionRef', data.transactionRef);
    if (data.chequeNumber) formData.append('chequeNumber', data.chequeNumber);
    if (data.remarks) formData.append('remarks', data.remarks);

    if (proofFiles && proofFiles.length > 0) {
      proofFiles.forEach((file) => {
        formData.append('proofFiles', file);
      });
    }

    const res = await apiClient.post<ApiResponse<{ payment: Payment; invoice: Invoice }>>(
      '/sales-purchase/payments',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      },
    );
    return res.data.data;
  },

  async getPayments(params?: {
    invoiceId?: string;
    partyId?: string;
    paymentType?: PaymentType;
    paymentMode?: PaymentMode;
    startDate?: string;
    endDate?: string;
  }): Promise<Payment[]> {
    const res = await apiClient.get<ApiResponse<Payment[]>>('/sales-purchase/payments', {
      params,
    });
    return res.data.data || [];
  },

  async deletePayment(id: string): Promise<{ invoice: Invoice }> {
    const res = await apiClient.delete<ApiResponse<{ invoice: Invoice }>>(
      `/sales-purchase/payments/${id}`,
    );
    return res.data.data;
  },

  // ── Outstanding & Reports ───────────────────────────────────────────────────
  async getOutstandingSummary(): Promise<OutstandingSummary> {
    const res = await apiClient.get<ApiResponse<OutstandingSummary>>(
      '/sales-purchase/outstanding/summary',
    );
    return res.data.data;
  },

  async getOutstandingReports(params: {
    reportType: 'PURCHASE' | 'SALES' | 'COMBINED' | 'PARTY_WISE' | 'AGEING';
    partyId?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
  }): Promise<any> {
    const res = await apiClient.get<ApiResponse<any>>(
      '/sales-purchase/outstanding/reports',
      { params },
    );
    return res.data.data;
  },

  async getPartyLedger(
    partyId: string,
    params?: { startDate?: string; endDate?: string },
  ): Promise<PartyLedgerResult> {
    const res = await apiClient.get<ApiResponse<PartyLedgerResult>>(
      `/sales-purchase/parties/${partyId}/ledger`,
      { params },
    );
    return res.data.data;
  },

  // File download / view helper URL
  getFileStreamUrl(fileId: string, download?: boolean): string {
    const token = localStorage.getItem('sbkt_token');
    const base = apiClient.defaults.baseURL || '/api/v1';
    const cleanBase = base.replace(/\/+$/, '');
    const cleanFileId = encodeURIComponent(fileId);
    const url = `${cleanBase}/sales-purchase/files/${cleanFileId}/stream`;

    const params = new URLSearchParams();
    if (token) {
      params.append('token', token);
    }
    if (download) {
      params.append('download', 'true');
    }
    const query = params.toString();
    return query ? `${url}?${query}` : url;
  },

  async getPresignedFileUrl(
    fileId: string,
    download?: boolean,
  ): Promise<{
    url: string | null;
    storageProvider: string;
    mimeType: string;
    originalName: string;
    expiresInSeconds?: number;
  }> {
    const cleanFileId = encodeURIComponent(fileId);
    const res = await apiClient.get<
      ApiResponse<{
        url: string | null;
        storageProvider: string;
        mimeType: string;
        originalName: string;
        expiresInSeconds?: number;
      }>
    >(`/sales-purchase/files/${cleanFileId}/presigned-url`, {
      params: download ? { download: 'true' } : undefined,
    });
    return res.data.data;
  },

  // ── Google Drive Diagnostics ────────────────────────────────────────────────
  async getGoogleDriveStatus(): Promise<any> {
    const res = await apiClient.get<ApiResponse<any>>('/sales-purchase/google-drive/status');
    return res.data.data;
  },

  async getRegisterReport(params: {
    startDate?: string;
    endDate?: string;
    invoiceType?: InvoiceType;
  }): Promise<
    Array<{
      id: string;
      invoiceType: InvoiceType;
      invoiceNumber: string;
      invoiceDate: string;
      partyName: string;
      billFileName: string;
      billPdfUrl: string;
      paidStatus: 'PAID' | 'NOT PAID';
      paidDate: string | null;
      chequeNumber: string;
      chequePhotoName: string;
      chequePhotoUrl: string;
    }>
  > {
    const res = await apiClient.get<ApiResponse<any>>('/sales-purchase/reports/register', { params });
    return res.data.data;
  },

  async downloadBillsZip(params: {
    startDate?: string;
    endDate?: string;
    invoiceType?: InvoiceType;
  }): Promise<Blob> {
    const res = await apiClient.get('/sales-purchase/reports/bills-zip', {
      params,
      responseType: 'blob',
    });
    return res.data as Blob;
  },

  async testGoogleDrive(): Promise<any> {
    const res = await apiClient.post<ApiResponse<any>>('/sales-purchase/google-drive/test');
    return res.data.data;
  },
};

