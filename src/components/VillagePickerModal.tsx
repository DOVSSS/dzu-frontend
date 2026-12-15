import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { getVillages, Village } from '../services/villageService';
import { queryKeys } from '../query/keys';
import { COLORS } from '../constants/theme';

type Props = {
  visible: boolean;
  selectedId: string | null;
  onSelect: (villageId: string) => Promise<unknown>;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  closeLabel?: string;
};

export default function VillagePickerModal({
  visible,
  selectedId,
  onSelect,
  onClose,
  title = 'Ваше село',
  subtitle,
  closeLabel = 'Закрыть',
}: Props) {
  const [savingId, setSavingId] = useState<string | null>(null);
  const { data: villages = [], isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.villages,
    queryFn: getVillages,
    enabled: visible,
    staleTime: 10 * 60_000,
  });

  const handleSelect = async (village: Village) => {
    if (savingId) return;
    try {
      setSavingId(village.id);
      await onSelect(village.id);
      onClose();
    } catch {
      Alert.alert('Ошибка', 'Не удалось сохранить село, попробуйте ещё раз');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

          {isLoading ? (
            <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 24 }} />
          ) : isError ? (
            <TouchableOpacity onPress={() => refetch()} style={styles.retry}>
              <Text style={styles.retryText}>Не удалось загрузить. Повторить</Text>
            </TouchableOpacity>
          ) : (
            <FlatList
              data={villages}
              keyExtractor={v => v.id}
              style={styles.list}
              renderItem={({ item }) => {
                const selected = item.id === selectedId;
                return (
                  <TouchableOpacity
                    style={[styles.row, selected && styles.rowSelected]}
                    onPress={() => handleSelect(item)}
                    disabled={!!savingId}
                  >
                    <Text style={[styles.rowText, selected && styles.rowTextSelected]}>
                      {item.isCity ? `г. ${item.name}` : item.name}
                    </Text>
                    {savingId === item.id ? (
                      <ActivityIndicator size="small" color={COLORS.primary} />
                    ) : selected ? (
                      <Ionicons name="checkmark" size={20} color={COLORS.primary} />
                    ) : null}
                  </TouchableOpacity>
                );
              }}
            />
          )}

          <TouchableOpacity style={styles.closeBtn} onPress={onClose} disabled={!!savingId}>
            <Text style={styles.closeText}>{closeLabel}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 32,
    maxHeight: '85%',
  },
  title: { fontSize: 20, fontWeight: '700', color: COLORS.text },
  subtitle: { fontSize: 14, color: COLORS.textSecondary, marginTop: 6 },
  list: { marginTop: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  rowSelected: { backgroundColor: COLORS.background },
  rowText: { fontSize: 16, color: COLORS.text },
  rowTextSelected: { fontWeight: '700', color: COLORS.primary },
  retry: { paddingVertical: 24, alignItems: 'center' },
  retryText: { color: COLORS.primary, fontWeight: '600' },
  closeBtn: {
    marginTop: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  closeText: { color: COLORS.textSecondary, fontWeight: '600', fontSize: 15 },
});
