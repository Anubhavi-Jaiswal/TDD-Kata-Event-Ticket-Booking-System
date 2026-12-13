import type { AuthResult, User } from '../types/api.ts';
import { apiClient } from './client.ts';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export const authApi = {
  async register(input: RegisterInput): Promise<AuthResult> {
    const res = await apiClient.post('/auth/register', input);
    return res.data.data;
  },
  async login(input: LoginInput): Promise<AuthResult> {
    const res = await apiClient.post('/auth/login', input);
    return res.data.data;
  },
  async me(): Promise<User> {
    const res = await apiClient.get('/auth/me');
    return res.data.data.user;
  },
};
