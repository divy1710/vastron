import apiClient from '@/lib/axios';

export interface FactoryProfile {
  id: string;
  name: string;
  code: string;
  address?: string;
  phone?: string;
  email?: string;
  logo?: string | null;
  timezone: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductionPreferences {
  dayShiftDurationHours: number;
  nightShiftDurationHours: number;
  dayShiftStartTime: string;
  nightShiftStartTime: string;
  defaultEfficiencyMode: 'AUTO' | 'CUSTOM';
  lowBeamMeterAlertThreshold: number;
  useBeamInDailyProduction?: boolean;
}

export interface SystemDiagnostics {
  application: {
    name: string;
    version: string;
    environment: string;
  };
  server: {
    status: 'ONLINE' | 'OFFLINE';
    nodeVersion: string;
    uptimeSeconds: number;
    serverTime: string;
  };
  database: {
    status: 'CONNECTED' | 'DISCONNECTED';
    provider: string;
    state: number;
    latencyMs: number | null;
  };
  features: Array<{
    id: string;
    name: string;
    active: boolean;
  }>;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

class SettingsService {
  async getFactoryProfile(): Promise<FactoryProfile> {
    const res = await apiClient.get<ApiResponse<FactoryProfile>>('/settings/factory');
    return res.data.data;
  }

  async updateFactoryProfile(data: Partial<FactoryProfile>): Promise<FactoryProfile> {
    const res = await apiClient.patch<ApiResponse<FactoryProfile>>('/settings/factory', data);
    return res.data.data;
  }

  async getProductionPreferences(): Promise<ProductionPreferences> {
    const res = await apiClient.get<ApiResponse<ProductionPreferences>>('/settings/production');
    return res.data.data;
  }

  async updateProductionPreferences(data: ProductionPreferences): Promise<ProductionPreferences> {
    const res = await apiClient.patch<ApiResponse<ProductionPreferences>>('/settings/production', data);
    return res.data.data;
  }

  async updateProfile(data: { name?: string; email?: string }) {
    const res = await apiClient.patch<ApiResponse<{ user: any }>>('/settings/account/profile', data);
    return res.data.data.user;
  }

  async updatePreferences(data: { theme?: 'light' | 'dark' | 'system'; language?: 'en' | 'gu' | 'hi' }) {
    const res = await apiClient.patch<ApiResponse<{ user: any }>>('/settings/account/preferences', data);
    return res.data.data.user;
  }

  async changePassword(data: { currentPassword: string; newPassword: string; confirmPassword: string }) {
    const res = await apiClient.post<ApiResponse<void>>('/settings/account/change-password', data);
    return res.data;
  }

  async getSystemDiagnostics(): Promise<SystemDiagnostics> {
    const res = await apiClient.get<ApiResponse<SystemDiagnostics>>('/settings/system');
    return res.data.data;
  }

  async getTelegramSettings(): Promise<{
    botConfigured: boolean;
    telegramEnabled: boolean;
    telegramChatIdConfigured: boolean;
    telegramChatId?: string;
    factoryName: string;
  }> {
    const res = await apiClient.get<ApiResponse<any>>('/settings/telegram');
    return res.data.data;
  }

  async updateTelegramSettings(data: {
    telegramEnabled: boolean;
    telegramChatId?: string;
  }): Promise<{
    botConfigured: boolean;
    telegramEnabled: boolean;
    telegramChatIdConfigured: boolean;
    telegramChatId?: string;
    factoryName: string;
  }> {
    const res = await apiClient.patch<ApiResponse<any>>('/settings/telegram', data);
    return res.data.data;
  }

  async testTelegramSettings(chatId?: string): Promise<{ messageId: string; chatId: string }> {
    const res = await apiClient.post<ApiResponse<{ messageId: string; chatId: string }>>(
      '/settings/telegram/test',
      { chatId },
    );
    return res.data.data;
  }

  async sendCurrentLowBeamAlerts(): Promise<{
    beamCount: number;
    sent: boolean;
    messageId?: string;
    message: string;
  }> {
    const res = await apiClient.post<
      ApiResponse<{ beamCount: number; sent: boolean; messageId?: string; message: string }>
    >('/settings/telegram/send-current-low-beams');
    return res.data.data;
  }

  async getTelegramAlertHistory(limit = 50): Promise<
    Array<{
      id: string;
      factoryId: string;
      beamId: string;
      beamNumber: string;
      machineNumber?: string | null;
      qualityName?: string | null;
      remainingMeters: number;
      thresholdMeters: number;
      averageProduction?: number | null;
      estimatedBhidan?: string | null;
      telegramMessageId?: string | null;
      status: 'SENT' | 'FAILED';
      errorMessage?: string | null;
      createdAt: string;
    }>
  > {
    const res = await apiClient.get<ApiResponse<any>>('/settings/telegram/history', {
      params: { limit },
    });
    return res.data.data;
  }

  async retryTelegramAlert(alertId: string) {
    const res = await apiClient.post<ApiResponse<any>>(`/settings/telegram/retry/${alertId}`);
    return res.data.data;
  }
}

export const settingsService = new SettingsService();
