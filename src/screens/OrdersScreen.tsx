import React, { useCallback, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet, ActivityIndicator,
  TouchableOpacity, RefreshControl, Alert, Linking,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getMyOrders, cancelOrder, rateOrder, Order, COURIER_VEHICLE_LABELS,
} from '../services/orderService';
import { COLORS, STATUS_MAP } from '../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { openInMaps } from '../utils/openInMaps';
import { queryKeys } from '../query/keys';

const ORDERS_POLL_MS = 10_000;

function orderTitle(order: Order): string {
  if (order.type === 'TAXI') return 'Такси';
  if (order.type === 'COURIER') return 'Вызов курьера';
  const names = (order.restaurants ?? []).map(r => r.name).filter(Boolean);
  return names.length > 0 ? names.join(', ') : 'Заказ';
}

function callPhone(phone: string) {
  Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`).catch(() => {
    Alert.alert('Не удалось позвонить', phone);
  });
}

export default function OrdersScreen() {
  const isFocused = useIsFocused();
  const queryClient = useQueryClient();
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [ratingId, setRatingId] = useState<string | null>(null);

  const {
    data: orders = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: queryKeys.myOrders,
    queryFn: getMyOrders,
    enabled: isFocused,
    refetchInterval: isFocused ? ORDERS_POLL_MS : false,
    staleTime: 0,
  });

  const onRefresh = useCallback(() => {
    refetch();
  }, [refetch]);

  const handleCancel = (order: Order) => {
    Alert.alert(
      'Отменить заказ?',
      `Заказ «${orderTitle(order)}» будет отменён`,
      [
        { text: 'Назад', style: 'cancel' },
        {
          text: 'Отменить',
          style: 'destructive',
          onPress: async () => {
            try {
              setCancellingId(order.id);
              const updated = await cancelOrder(order.id);
              queryClient.setQueryData<Order[]>(queryKeys.myOrders, (prev) =>
                prev?.map(o => (o.id === updated.id ? updated : o)) ?? [updated],
              );
            } catch (e: any) {
              const message = e?.response?.data?.message;
              Alert.alert(
                'Не удалось отменить заказ',
                typeof message === 'string' ? message : 'Попробуйте ещё раз',
              );
              refetch();
            } finally {
              setCancellingId(null);
            }
          },
        },
      ],
    );
  };

  const handleRate = async (order: Order, rating: number) => {
    try {
      setRatingId(order.id);
      const updated = await rateOrder(order.id, rating);
      queryClient.setQueryData<Order[]>(queryKeys.myOrders, (prev) =>
        prev?.map(o => (o.id === updated.id ? { ...o, rating: updated.rating } : o)) ?? [updated],
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.restaurantsCatalog });
    } catch (e: any) {
      const message = e?.response?.data?.message;
      Alert.alert(
        'Не удалось оценить заказ',
        typeof message === 'string' ? message : 'Попробуйте ещё раз',
      );
      refetch();
    } finally {
      setRatingId(null);
    }
  };

  const errorMessage =
    (error as any)?.response?.data?.message
    ?? (error as Error)?.message
    ?? 'Ошибка загрузки';

  if (isLoading && orders.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (isError && orders.length === 0) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{errorMessage}</Text>
        <TouchableOpacity onPress={() => refetch()} style={styles.btn}>
          <Text style={styles.btnText}>Повторить</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <FlatList
      data={orders}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.list}
      initialNumToRender={6}
      maxToRenderPerBatch={4}
      windowSize={5}
      removeClippedSubviews
      refreshControl={
        <RefreshControl
          refreshing={isFetching && !isLoading}
          onRefresh={onRefresh}
          tintColor={COLORS.primary}
        />
      }
      ListHeaderComponent={
        orders.length > 0
          ? <Text style={styles.count}>{orders.length} заказов</Text>
          : null
      }
      ListEmptyComponent={
        <View style={styles.centered}>
          <Text style={styles.emptyIcon}>📦</Text>
          <Text style={styles.emptyTitle}>Заказов пока нет</Text>
          <Text style={styles.emptySubtitle}>Сделайте первый заказ!</Text>
        </View>
      }
      renderItem={({ item }) => {
        const isCourierCall = item.type === 'COURIER';
        const isTaxi = item.type === 'TAXI' || isCourierCall;
        const isPickup = item.type === 'PICKUP';
        const isDineIn = item.type === 'DINE_IN';
        const baseStatus = STATUS_MAP[item.status] ?? { label: item.status, color: COLORS.textMuted };
        const status = isDineIn && item.status === 'READY'
          ? { ...baseStatus, label: 'Готов — в зал' }
          : isDineIn && item.status === 'DELIVERED'
            ? { ...baseStatus, label: 'Подан' }
            : isPickup && item.status === 'READY'
              ? { ...baseStatus, label: 'Готов — заберите' }
              : isPickup && item.status === 'DELIVERED'
                ? { ...baseStatus, label: 'Выдан' }
                : baseStatus;
        const isDelivering = item.status === 'DELIVERING';
        const canCancel = isTaxi
          ? (item.status === 'PENDING' || item.status === 'READY') && !item.courier
          : item.status === 'PENDING';
        const restaurantPhones = isTaxi
          ? []
          : (item.restaurants ?? []).filter(r => !!r.phone);
        const restaurantPlaces = isTaxi
          ? []
          : (item.restaurants ?? []).filter(r => r.lat != null && r.lng != null);

        return (
          <View style={styles.card}>
            <View style={[styles.cardAccent, { backgroundColor: status.color }]} />
            <View style={styles.cardContent}>
              <View style={styles.cardHeader}>
                <Text style={styles.reference} numberOfLines={2}>{orderTitle(item)}</Text>
                <View style={styles.headerBadges}>
                  {isTaxi && (
                    <View style={styles.taxiBadge}>
                      <Text style={styles.taxiBadgeText}>
                        {isCourierCall
                          ? `📦 ${item.vehicleType ? COURIER_VEHICLE_LABELS[item.vehicleType] : 'Курьер'}`
                          : '🚕 Такси'}
                      </Text>
                    </View>
                  )}
                  {isPickup && (
                    <View style={styles.pickupBadge}>
                      <Text style={styles.pickupBadgeText}>🏃 Самовывоз</Text>
                    </View>
                  )}
                  {isDineIn && (
                    <View style={styles.pickupBadge}>
                      <Text style={styles.pickupBadgeText}>🍽️ В зал</Text>
                    </View>
                  )}
                  <View style={[styles.badge, { backgroundColor: status.color + '18' }]}>
                    <Text style={[styles.badgeText, { color: status.color }]}>{status.label}</Text>
                  </View>
                </View>
              </View>

              {restaurantPlaces.map(r => (
                <TouchableOpacity
                  key={`map-${r.id}`}
                  style={styles.restaurantPhone}
                  onPress={() => openInMaps(r.lat!, r.lng!, r.name)}
                  accessibilityRole="button"
                  accessibilityLabel={`Ресторан ${r.name} на карте`}
                >
                  <Ionicons name="location" size={16} color={COLORS.primary} />
                  <Text style={styles.restaurantPhoneText}>
                    {restaurantPlaces.length > 1 ? `${r.name} на карте` : 'Ресторан на карте'}
                  </Text>
                </TouchableOpacity>
              ))}

              {restaurantPhones.map(r => (
                <TouchableOpacity
                  key={r.id}
                  style={styles.restaurantPhone}
                  onPress={() => callPhone(r.phone!)}
                  accessibilityRole="button"
                  accessibilityLabel={`Позвонить в ресторан ${r.name}`}
                >
                  <Text style={styles.restaurantPhoneText}>
                    📞 {restaurantPhones.length > 1 ? `${r.name}: ` : ''}{r.phone}
                  </Text>
                </TouchableOpacity>
              ))}

              {isTaxi ? (
                <View style={styles.taxiAddresses}>
                  <Text style={styles.taxiAddrLabel}>Откуда</Text>
                  <Text style={styles.taxiAddrText}>{item.deliveryAddress ?? '—'}</Text>
                  <Text style={[styles.taxiAddrLabel, { marginTop: 8 }]}>Куда</Text>
                  <Text style={styles.taxiAddrText}>{item.destinationAddress ?? '—'}</Text>
                  {item.comment ? (
                    <Text style={styles.taxiComment}>💬 {item.comment}</Text>
                  ) : null}
                </View>
              ) : (
                item.items.map(i => (
                  <View key={i.id} style={styles.itemRow}>
                    <Text style={styles.itemName} numberOfLines={1}>{i.productName}</Text>
                    <Text style={styles.itemMeta}>{i.quantity} × {i.price} ₽</Text>
                  </View>
                ))
              )}

              {isDelivering && item.courier && (
                <View style={styles.courierBlock}>
                  <Text style={styles.courierText}>
                    🚴 {item.courier.name} · {item.courier.phone}
                  </Text>
                </View>
              )}

              <View style={styles.cardFooter}>
                <Text style={styles.date}>
                  {new Date(item.createdAt).toLocaleDateString('ru-RU', {
                    day: 'numeric', month: 'short',
                    hour: '2-digit', minute: '2-digit',
                  })}
                </Text>
                <Text style={styles.total}>
                  {isCourierCall && item.outOfVillage ? 'Договорная' : `${item.total} ₽`}
                </Text>
              </View>

              {!isTaxi && item.status === 'DELIVERED' && (
                <View style={styles.ratingBlock}>
                  <Text style={styles.ratingLabel}>
                    {item.rating != null ? 'Ваша оценка' : 'Оцените ресторан'}
                  </Text>
                  <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map(star => {
                      const filled = item.rating != null && star <= item.rating;
                      const disabled = item.rating != null || ratingId === item.id;
                      return (
                        <TouchableOpacity
                          key={star}
                          style={styles.starBtn}
                          onPress={() => handleRate(item, star)}
                          disabled={disabled}
                          accessibilityRole="button"
                          accessibilityLabel={`Оценка ${star} из 5`}
                          accessibilityState={{ disabled, selected: filled }}
                        >
                          <Ionicons
                            name={filled ? 'star' : 'star-outline'}
                            size={28}
                            color={filled ? '#F59E0B' : COLORS.textSecondary}
                          />
                        </TouchableOpacity>
                      );
                    })}
                    {ratingId === item.id && (
                      <ActivityIndicator size="small" color={COLORS.primary} />
                    )}
                  </View>
                </View>
              )}

              {canCancel && (
                <TouchableOpacity
                  style={[styles.cancelBtn, cancellingId === item.id && styles.cancelBtnDisabled]}
                  onPress={() => handleCancel(item)}
                  disabled={cancellingId === item.id}
                >
                  {cancellingId === item.id
                    ? <ActivityIndicator color={COLORS.error} size="small" />
                    : <Text style={styles.cancelBtnText}>Отменить заказ</Text>
                  }
                </TouchableOpacity>
              )}
            </View>
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, paddingBottom: 32, backgroundColor: COLORS.background, flexGrow: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10, padding: 24 },
  count: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 12 },
  ratingBlock: {
    marginTop: 10, paddingTop: 10,
    borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  ratingLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  starsRow: { flexDirection: 'row', alignItems: 'center' },
  starBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  card: {
    flexDirection: 'row', backgroundColor: COLORS.card, borderRadius: 16,
    marginBottom: 12, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
  },
  cardAccent: { width: 4 },
  cardContent: { flex: 1, padding: 14 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  reference: { fontSize: 15, fontWeight: '700', color: COLORS.text, flexShrink: 1, marginRight: 8 },
  restaurantPhone: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.background,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
    minHeight: 44,
  },
  restaurantPhoneText: { fontSize: 14, fontWeight: '600', color: COLORS.primary },
  headerBadges: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  taxiBadge: {
    backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20,
  },
  taxiBadgeText: { fontSize: 11, fontWeight: '700', color: '#92400E' },
  pickupBadge: {
    backgroundColor: '#E0F2FE', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20,
  },
  pickupBadgeText: { fontSize: 11, fontWeight: '700', color: '#075985' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  taxiAddresses: { marginBottom: 4 },
  taxiAddrLabel: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  taxiAddrText: { fontSize: 13, color: COLORS.text, marginTop: 2 },
  taxiComment: { fontSize: 12, color: COLORS.textSecondary, marginTop: 8, fontStyle: 'italic' },

  itemRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  itemName: { flex: 1, fontSize: 13, color: COLORS.text, marginRight: 8 },
  itemMeta: { fontSize: 13, color: COLORS.textSecondary },

  courierBlock: {
    backgroundColor: '#FFF7ED', borderRadius: 8, padding: 8, marginTop: 8,
  },
  courierText: { fontSize: 13, color: '#C2410C', fontWeight: '600' },

  cardFooter: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  date: { fontSize: 12, color: COLORS.textMuted },
  total: { fontSize: 16, fontWeight: '700', color: COLORS.text },

  cancelBtn: {
    marginTop: 10, paddingVertical: 8, borderRadius: 8,
    borderWidth: 1, borderColor: COLORS.error,
    alignItems: 'center',
  },
  cancelBtnDisabled: { opacity: 0.5 },
  cancelBtnText: { color: COLORS.error, fontWeight: '600', fontSize: 13 },

  emptyIcon: { fontSize: 48 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  emptySubtitle: { fontSize: 14, color: COLORS.textSecondary },
  errorText: { color: COLORS.error, fontSize: 15 },
  btn: { backgroundColor: COLORS.primary, paddingVertical: 10, paddingHorizontal: 20, borderRadius: 10 },
  btnText: { color: '#fff', fontWeight: '600' },
});
