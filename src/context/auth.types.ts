// src/context/auth.types.ts
import { User } from '../types/api.types';
export type { User };
export interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, phone: string) => Promise<void>;
  /** Возвращает needsName: true, если это новый аккаунт без имени — модалка входа остаётся открытой. */
  loginWithPhone: (phone: string, code: string) => Promise<{ needsName: boolean }>;
  /** null — звонка ещё не было. */
  checkPhoneCall: (phone: string, token: string) => Promise<{ needsName: boolean } | null>;
  logout: () => Promise<void>;
  updateUser: (data: Partial<User>) => Promise<void>;
  requireAuth: (action: () => void) => void;
  deleteAccount: () => Promise<void>;
}