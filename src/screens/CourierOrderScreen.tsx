import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  ActivityIndicator, Alert, ScrollView,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import type { LucideIcon } from 'lucide-react-native';
import { Car, Truck, Container } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import {
  createCourierOrder,
  COURIER_VEHICLE_LABELS,
  type CourierVehicleType,
} from '../services/orderService';
import { getSettings, Settings } from '../services/settingsService';
import { COLORS } from '../constants/theme';
import { queryKeys } from '../query/keys';

const DEFAULT_SETTINGS: Settings = {
  deliveryFee: 150,
  serviceFee: 50,
  taxiFee: 200,
  courierPickupFee: 300,
  courierTruckFee: 500,
};

/** Цена по селу вместе с сервисным сбором — клиенту показывается одной суммой. */
function villagePriceFor(type: CourierVehicleType, settings: Settings): number {
  const serviceFee = settings.serviceFee ?? DEFAULT_SETTINGS.serviceFee;
  if (type === 'PICKUP') return (settings.courierPickupFee ?? DEFAULT_SETTINGS.courierPickupFee!) + serviceFee;
  if (type === 'TRUCK') return (settings.courierTruckFee ?? DEFAULT_SETTINGS.courierTruckFee!) + serviceFee;
  return (settings.taxiFee ?? DEFAULT_SETTINGS.taxiFee) + serviceFee;
}

const VEHICLES: { type: CourierVehicleType; icon: LucideIcon; hint: string }[] = [
  { type: 'CAR', icon: Car, hint: 'Пакеты, коробки' },
  { type: 'PICKUP', icon: Truck, hint: 'Мебель, техника' },
  { type: 'TRUCK', icon: Container, hint: 'Большие грузы' },
];

export default function CourierOrderScreen({ navigation }: { navigation: { goBack: () => void } }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [vehicleType, setVehicleType] = useState<CourierVehicleType>('CAR');
  const [outOfVillage, setOutOfVillage] = useState(false);
  const [pickupAddress, setPickupAddress] = useState(user?.address ?? '');
  const [destinationAddress, setDestinationAddress] = useState('');
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: settings = DEFAULT_SETTINGS } = useQuery({
    queryKey: queryKeys.settings,
    queryFn: getSettings,
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (!user?.address) return;
    setPickupAddress((current) => (current === '' ? user.address! : current));
  }, [user?.address]);

  const villagePrice = villagePriceFor(vehicleType, settings);

  const handleOrder = async () => {
    if (!pickupAddress.trim()) {
      Alert.alert('Ошибка', 'Укажите, откуда забрать');
      return;
    }
    if (!destinationAddress.trim()) {
      Alert.alert('Ошибка', 'Укажите, куда доставить');
      return;
    }
    if (!comment.trim()) {
      Alert.alert('Ошибка', 'Опишите, что нужно перевезти');
      return;
    }

    setIsSubmitting(true);
    try {
      let deliveryLat: number | undefined;
      let deliveryLng: number | undefined;

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        try {
          const location = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          deliveryLat = location.coords.latitude;
          deliveryLng = location.coords.longitude;
        } catch {
          // continue without coordinates
        }
      }

      const order = await createCourierOrder({
        vehicleType,
        outOfVillage,
        deliveryAddress: pickupAddress.trim(),
        destinationAddress: destinationAddress.trim(),
        comment: comment.trim(),
        ...(deliveryLat != null && deliveryLng != null ? { deliveryLat, deliveryLng } : {}),
      });

      await queryClient.invalidateQueries({ queryKey: queryKeys.myOrders });
      Alert.alert(
        '📦 Курьер вызван!',
        outOfVillage
          ? `Номер заказа: #${order.reference}\nКурьер позвонит, чтобы договориться о цене.`
          : `Номер заказа: #${order.reference}`,
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string | string[] } }; message?: string };
      const message = err?.response?.data?.message || err?.message || 'Не удалось вызвать курьера';
      Alert.alert('Ошибка', Array.isArray(message) ? message[0] : message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.sectionTitle}>Машина</Text>
      <View style={styles.vehicleRow}>
        {VEHICLES.map(({ type, icon: Icon, hint }) => {
          const selected = vehicleType === type;
          return (
            <TouchableOpacity
              key={type}
              style={[styles.vehicleCard, selected && styles.vehicleCardSelected]}
              onPress={() => setVehicleType(type)}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${COURIER_VEHICLE_LABELS[type]}: ${hint}`}
            >
              <Icon size={30} color={selected ? COLORS.primary : COLORS.textSecondary} />
              <Text style={[styles.vehicleTitle, selected && styles.vehicleTitleSelected]}>
                {COURIER_VEHICLE_LABELS[type]}
              </Text>
              <Text style={styles.vehicleHint}>{hint}</Text>
              <Text style={[styles.vehiclePrice, selected && styles.vehicleTitleSelected]}>
                {villagePriceFor(type, settings)} ₽
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.sectionTitle}>Куда везём</Text>
      <View style={styles.zoneRow}>
        <TouchableOpacity
          style={[styles.zoneBtn, !outOfVillage && styles.zoneBtnSelected]}
          onPress={() => setOutOfVillage(false)}
          activeOpacity={0.8}
          accessibilityRole="radio"
          accessibilityState={{ selected: !outOfVillage }}
        >
          <Text style={[styles.zoneTitle, !outOfVillage && styles.zoneTitleSelected]}>По селу</Text>
          <Text style={styles.zonePrice}>{villagePrice} ₽</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.zoneBtn, outOfVillage && styles.zoneBtnSelected]}
          onPress={() => setOutOfVillage(true)}
          activeOpacity={0.8}
          accessibilityRole="radio"
          accessibilityState={{ selected: outOfVillage }}
        >
          <Text style={[styles.zoneTitle, outOfVillage && styles.zoneTitleSelected]}>За село</Text>
          <Text style={styles.zonePrice}>Договорная</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.label}>Откуда забрать *</Text>
      <TextInput
        style={[styles.input, styles.inputMultiline]}
        value={pickupAddress}
        onChangeText={setPickupAddress}
        placeholder="Адрес, где забрать груз"
        placeholderTextColor={COLORS.textMuted}
        multiline
      />

      <Text style={styles.label}>Куда доставить *</Text>
      <TextInput
        style={[styles.input, styles.inputMultiline]}
        value={destinationAddress}
        onChangeText={setDestinationAddress}
        placeholder={outOfVillage ? 'Населённый пункт и адрес' : 'Адрес доставки'}
        placeholderTextColor={COLORS.textMuted}
        multiline
      />

      <Text style={styles.label}>Что везём *</Text>
      <TextInput
        style={[styles.input, styles.inputMultiline]}
        value={comment}
        onChangeText={setComment}
        placeholder="Например: холодильник, 2 мешка цемента"
        placeholderTextColor={COLORS.textMuted}
        multiline
        maxLength={1000}
      />

      <View style={styles.priceRow}>
        <Text style={styles.priceLabel}>Стоимость</Text>
        <Text style={styles.priceValue}>{outOfVillage ? 'Договорная' : `${villagePrice} ₽`}</Text>
      </View>
      {outOfVillage && (
        <Text style={styles.priceNote}>Курьер свяжется с вами и назовёт цену.</Text>
      )}

      <TouchableOpacity
        style={[styles.btn, isSubmitting && styles.btnDisabled]}
        onPress={handleOrder}
        disabled={isSubmitting}
      >
        {isSubmitting
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.btnText}>Вызвать курьера</Text>
        }
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 32 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 8, marginTop: 4 },
  vehicleRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  vehicleCard: {
    flex: 1, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 6,
    backgroundColor: COLORS.card, borderRadius: 12,
    borderWidth: 1.5, borderColor: COLORS.border, gap: 4,
  },
  vehicleCardSelected: { borderColor: COLORS.primary, backgroundColor: COLORS.primary + '10' },
  vehicleTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text, marginTop: 2 },
  vehicleTitleSelected: { color: COLORS.primary },
  vehicleHint: { fontSize: 11, color: COLORS.textSecondary, textAlign: 'center' },
  vehiclePrice: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginTop: 2 },
  zoneRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  zoneBtn: {
    flex: 1, paddingVertical: 12, alignItems: 'center',
    backgroundColor: COLORS.card, borderRadius: 12,
    borderWidth: 1.5, borderColor: COLORS.border,
  },
  zoneBtnSelected: { borderColor: COLORS.primary, backgroundColor: COLORS.primary + '10' },
  zoneTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  zoneTitleSelected: { color: COLORS.primary },
  zonePrice: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  label: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 4, marginTop: 12 },
  input: {
    backgroundColor: COLORS.card, borderRadius: 12,
    padding: 14, fontSize: 15, color: COLORS.text,
    borderWidth: 1, borderColor: COLORS.border,
  },
  inputMultiline: { minHeight: 72, textAlignVertical: 'top' },
  priceRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: 20, padding: 14, backgroundColor: COLORS.card, borderRadius: 12,
    borderWidth: 1, borderColor: COLORS.border,
  },
  priceLabel: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  priceValue: { fontSize: 18, fontWeight: '700', color: COLORS.primary },
  priceNote: { fontSize: 13, color: COLORS.textSecondary, marginTop: 8 },
  btn: {
    backgroundColor: COLORS.primary, borderRadius: 12,
    paddingVertical: 16, alignItems: 'center', marginTop: 24,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
