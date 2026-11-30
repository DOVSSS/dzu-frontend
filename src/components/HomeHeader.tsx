import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Pressable,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import SupportButton from './SupportButton';
import { COLORS } from '../constants/theme';

const LABEL = '#7A6E66';
const ADDRESS = '#1F1A17';
const PIN = '#FF6B35';
const BORDER = '#F0E2D9';

export default function HomeHeader() {
  const insets = useSafeAreaInsets();
  const { user, updateUser, requireAuth } = useAuth();
  const [addressOpen, setAddressOpen] = useState(false);
  const [draftAddress, setDraftAddress] = useState(user?.address ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (addressOpen) {
      setDraftAddress(user?.address ?? '');
    }
  }, [addressOpen, user?.address]);

  const displayAddress = user?.address?.trim() ? user.address.trim() : 'Укажите адрес';

  const openAddressEditor = () => {
    requireAuth(() => setAddressOpen(true));
  };

  const saveAddress = async () => {
    if (!draftAddress.trim()) {
      Alert.alert('Ошибка', 'Адрес не может быть пустым');
      return;
    }
    try {
      setSaving(true);
      await updateUser({ address: draftAddress.trim() });
      setAddressOpen(false);
    } catch {
      Alert.alert('Ошибка', 'Не удалось сохранить адрес');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 8 }]}>
      <View style={styles.row}>
        <TouchableOpacity
          style={styles.addressHit}
          onPress={openAddressEditor}
          activeOpacity={0.7}
          accessibilityLabel="Адрес доставки"
        >
          <View style={styles.pinBox}>
            <Ionicons name="location" size={22} color={PIN} />
          </View>
          <View style={styles.addressText}>
            <Text style={styles.label}>Доставка по адресу</Text>
            <View style={styles.addressRow}>
              <Text style={styles.address} numberOfLines={1}>
                {displayAddress}
              </Text>
              <Ionicons name="chevron-down" size={18} color={ADDRESS} />
            </View>
          </View>
        </TouchableOpacity>

        <SupportButton />
      </View>

      <Modal
        visible={addressOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAddressOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setAddressOpen(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Адрес доставки</Text>
            <TextInput
              style={styles.input}
              value={draftAddress}
              onChangeText={setDraftAddress}
              placeholder="ул. Пушкина, д. 1, кв. 10"
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={3}
              autoFocus
            />
            <TouchableOpacity
              style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
              onPress={saveAddress}
              disabled={saving}
            >
              {saving
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.saveBtnText}>Сохранить</Text>}
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: COLORS.background,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  addressHit: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pinBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: PIN,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 2,
  },
  addressText: {
    flex: 1,
  },
  label: {
    fontSize: 12,
    color: LABEL,
    marginBottom: 1,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  address: {
    flexShrink: 1,
    fontSize: 17,
    fontWeight: '700',
    color: ADDRESS,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: ADDRESS,
  },
  input: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: ADDRESS,
    minHeight: 90,
    textAlignVertical: 'top',
  },
  saveBtn: {
    backgroundColor: PIN,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
