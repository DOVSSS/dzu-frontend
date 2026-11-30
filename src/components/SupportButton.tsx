import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Pressable,
  Linking,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { WHATSAPP_URL, TELEGRAM_URL } from '../constants/contacts';
import { COLORS } from '../constants/theme';

const LABEL = '#7A6E66';
const TEXT = '#1F1A17';
const BORDER = '#F0E2D9';

export const AUTH_SUPPORT_HINT =
  'Не получается войти или зарегистрироваться? Напишите нам — поможем.';

type Props = {
  style?: StyleProp<ViewStyle>;
  subtitle?: string;
};

export default function SupportButton({ style, subtitle }: Props) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);

  const openLink = (url: string) => {
    setOpen(false);
    Linking.openURL(url);
  };

  return (
    <>
      <TouchableOpacity
        style={[styles.hit, style]}
        onPress={() => setOpen(true)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Связаться с поддержкой"
      >
        <View style={styles.btn}>
          <Ionicons name="headset-outline" size={22} color={TEXT} />
        </View>
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable
            style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.handle} />
            <Text style={styles.title}>Связаться с нами</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

            <TouchableOpacity
              style={styles.item}
              onPress={() => openLink(WHATSAPP_URL)}
              accessibilityLabel="WhatsApp"
            >
              <Ionicons name="chatbubble-ellipses-outline" size={22} color={TEXT} />
              <Text style={styles.itemText}>WhatsApp</Text>
              <Ionicons name="chevron-forward" size={18} color={LABEL} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.item}
              onPress={() => openLink(TELEGRAM_URL)}
              accessibilityLabel="Telegram"
            >
              <Ionicons name="paper-plane-outline" size={22} color={TEXT} />
              <Text style={styles.itemText}>Telegram</Text>
              <Ionicons name="chevron-forward" size={18} color={LABEL} />
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  hit: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.card,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: BORDER,
    marginBottom: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: TEXT,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: LABEL,
    marginBottom: 8,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER,
  },
  itemText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    color: TEXT,
  },
});
