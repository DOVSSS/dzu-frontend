import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Linking,
  Platform,
  Image,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SECTION_COLORS } from '../constants/theme';
import {
  ANDROID_MARKET_URL,
  ANDROID_STORE_URL,
  IOS_STORE_URL,
} from '../services/appVersionService';

type Props = {
  storeUrl?: string;
};

async function openStore(storeUrl?: string) {
  if (Platform.OS === 'android') {
    try {
      await Linking.openURL(ANDROID_MARKET_URL);
      return;
    } catch {
      // На части устройств нет Play Маркета — открываем страницу в браузере.
    }
    await Linking.openURL(storeUrl || ANDROID_STORE_URL);
    return;
  }

  await Linking.openURL(storeUrl || IOS_STORE_URL);
}

export default function ForceUpdateScreen({ storeUrl }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + 24, paddingBottom: Math.max(insets.bottom, 24) },
      ]}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <Image source={require('../../assets/icon.png')} style={styles.logo} />
          <View style={styles.iconWrap}>
            <Ionicons name="arrow-up-circle" size={36} color={COLORS.primary} />
          </View>
          <Text style={styles.title}>Ваша версия устарела</Text>
          <View style={styles.underline} />
          <Text style={styles.subtitle}>
            Обновите приложение, чтобы продолжить пользоваться DZU. Это займёт меньше минуты.
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          onPress={() => {
            openStore(storeUrl).catch(() => {});
          }}
          accessibilityRole="button"
          accessibilityLabel="Обновить приложение"
        >
          <Text style={styles.buttonText}>Обновить</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: 24,
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  hero: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
  },
  logo: {
    width: 88,
    height: 88,
    borderRadius: 22,
    marginBottom: 20,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    color: SECTION_COLORS.title,
    textAlign: 'center',
  },
  underline: {
    width: 72,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.primary,
    marginTop: 10,
    marginBottom: 14,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: SECTION_COLORS.subtitle,
    textAlign: 'center',
    maxWidth: 320,
  },
  button: {
    height: 52,
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    alignSelf: 'stretch',
  },
  pressed: { opacity: 0.85 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
