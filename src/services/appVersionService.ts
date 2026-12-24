import { api } from './api';

export const IOS_STORE_URL = 'https://apps.apple.com/us/app/dzu/id6793251982?l=ru';
export const ANDROID_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.butu.frontend';
export const ANDROID_MARKET_URL = 'market://details?id=com.butu.frontend';

export interface AppVersionInfo {
  minIosVersion: string;
  minAndroidVersion: string;
  iosStoreUrl?: string;
  androidStoreUrl?: string;
}

export const getAppVersion = async (): Promise<AppVersionInfo> => {
  const response = await api.get('/app-version', { timeout: 8000 });
  return response.data;
};
