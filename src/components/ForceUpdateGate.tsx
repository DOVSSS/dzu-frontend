import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as SplashScreen from 'expo-splash-screen';
import ForceUpdateScreen from './ForceUpdateScreen';
import { getAppVersion } from '../services/appVersionService';
import { isVersionLower } from '../utils/compareVersions';
import { COLORS } from '../constants/theme';

const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

function currentAppVersion(): string | null {
  return Constants.nativeAppVersion || Constants.expoConfig?.version || null;
}

export default function ForceUpdateGate({ children }: { children: React.ReactNode }) {
  const skipCheck = Platform.OS === 'web' || isExpoGo;
  const [checked, setChecked] = useState(skipCheck);
  const [storeUrl, setStoreUrl] = useState<string | undefined>();
  const [blocked, setBlocked] = useState(false);

  const checkVersion = useCallback(async () => {
    if (skipCheck) {
      setBlocked(false);
      setChecked(true);
      return;
    }

    const current = currentAppVersion();
    if (!current) {
      setBlocked(false);
      setChecked(true);
      return;
    }

    try {
      const info = await getAppVersion();
      const minimum =
        Platform.OS === 'ios' ? info.minIosVersion : info.minAndroidVersion;
      const url =
        Platform.OS === 'ios' ? info.iosStoreUrl : info.androidStoreUrl;
      const outdated = !!minimum && isVersionLower(current, minimum);
      setStoreUrl(url);
      setBlocked(outdated);
    } catch {
      // Сервер недоступен — не запираем клиента.
      setBlocked(false);
    } finally {
      setChecked(true);
    }
  }, [skipCheck]);

  useEffect(() => {
    checkVersion();
  }, [checkVersion]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        checkVersion();
      }
    });
    return () => sub.remove();
  }, [checkVersion]);

  useEffect(() => {
    if (blocked) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [blocked]);

  if (!checked) {
    return <View style={{ flex: 1, backgroundColor: COLORS.background }} />;
  }

  if (blocked) {
    return <ForceUpdateScreen storeUrl={storeUrl} />;
  }

  return <>{children}</>;
}
