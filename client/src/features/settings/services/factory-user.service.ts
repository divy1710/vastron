import apiClient from '@/lib/axios';
import type { ApiSuccessResponse } from '@/types/index';
import type { UserRole } from '@/features/auth/types/auth.types';

export interface FactoryUserItem {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  factoryId?: string;
  modulePermissions?: Record<string, boolean>;
  isActive: boolean;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFactoryUserInput {
  name: string;
  email: string;
  phone?: string;
  password: string;
  role: UserRole;
  modulePermissions?: Record<string, boolean>;
  isActive?: boolean;
}

export interface UpdateFactoryUserInput {
  name?: string;
  email?: string;
  phone?: string;
  role?: UserRole;
}

export interface FactoryUsersQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
  isActive?: boolean;
}

export const factoryUserService = {
  async listUsers(params?: FactoryUsersQueryParams): Promise<{
    users: FactoryUserItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const res = await apiClient.get<
      ApiSuccessResponse<{
        users: FactoryUserItem[];
        pagination: { page: number; limit: number; total: number; totalPages: number };
      }>
    >('/factory/users', { params });
    return res.data.data;
  },

  async getUser(id: string): Promise<FactoryUserItem> {
    const res = await apiClient.get<ApiSuccessResponse<{ user: FactoryUserItem }>>(
      `/factory/users/${id}`,
    );
    return res.data.data.user;
  },

  async createUser(input: CreateFactoryUserInput): Promise<FactoryUserItem> {
    const res = await apiClient.post<ApiSuccessResponse<{ user: FactoryUserItem }>>(
      '/factory/users',
      input,
    );
    return res.data.data.user;
  },

  async updateUser(id: string, input: UpdateFactoryUserInput): Promise<FactoryUserItem> {
    const res = await apiClient.patch<ApiSuccessResponse<{ user: FactoryUserItem }>>(
      `/factory/users/${id}`,
      input,
    );
    return res.data.data.user;
  },

  async updatePermissions(
    id: string,
    permissions: Record<string, boolean>,
  ): Promise<FactoryUserItem> {
    const res = await apiClient.patch<ApiSuccessResponse<{ user: FactoryUserItem }>>(
      `/factory/users/${id}/permissions`,
      { permissions },
    );
    return res.data.data.user;
  },

  async changeStatus(id: string, isActive: boolean): Promise<FactoryUserItem> {
    const res = await apiClient.patch<ApiSuccessResponse<{ user: FactoryUserItem }>>(
      `/factory/users/${id}/status`,
      { isActive },
    );
    return res.data.data.user;
  },

  async resetPassword(id: string, newPassword: string): Promise<void> {
    await apiClient.post(`/factory/users/${id}/reset-password`, { newPassword });
  },
};

