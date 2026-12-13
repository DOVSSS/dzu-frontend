import apiClient from './api';
import {
  LoginRequest,
  RegisterRequest,
  AuthResponse,
  CheckPhoneCallResponse,
  SendPhoneCodeResponse,
  User,
} from '../types/api.types';

// --- Login ---
// POST /auth/login
// Принимает email + password, возвращает user + token
export const loginRequest = async (
  data: LoginRequest,
): Promise<AuthResponse> => {
  const response = await apiClient.post<AuthResponse>('/auth/login', data);
  
  return response.data;
};

// --- Register ---
// POST /auth/register — запасной вариант, если вход по телефону не получается
export const registerRequest = async (
  data: RegisterRequest,
): Promise<AuthResponse> => {
  const response = await apiClient.post<AuthResponse>('/auth/register', data);
  return response.data;
};

// --- Phone login ---
// POST /auth/phone/send-code → POST /auth/phone/verify
// Аккаунт создаётся автоматически при первом входе
export const sendPhoneCodeRequest = async (phone: string): Promise<SendPhoneCodeResponse> => {
  const response = await apiClient.post<SendPhoneCodeResponse>('/auth/phone/send-code', { phone });
  return response.data;
};

export const checkPhoneCallRequest = async (phone: string, token: string): Promise<CheckPhoneCallResponse> => {
  const response = await apiClient.post<CheckPhoneCallResponse>('/auth/phone/check-call', { phone, token });
  return response.data;
};

export const verifyPhoneCodeRequest = async (phone: string, code: string): Promise<AuthResponse> => {
  const response = await apiClient.post<AuthResponse>('/auth/phone/verify', { phone, code });
  return response.data;
};

// --- Get current user ---
// GET /auth/me
// Токен подставляется автоматически через interceptor
// Используется при старте приложения для восстановления сессии
export const getMeRequest = async (): Promise<User> => {
  const response = await apiClient.get<User>('/auth/me');
  return response.data;
};
