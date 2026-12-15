import React, { useCallback, memo } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, Dimensions, StatusBar,
} from 'react-native';
import CachedRemoteImage from '../components/CachedRemoteImage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getRestaurantsCatalog,
  getRestaurantById,
  type CatalogSection,
} from '../services/restaurantService';
import type { RestaurantCatalogItem } from '../types/api.types';
import { COLORS, SPACING } from '../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { queryKeys } from '../query/keys';
import { useMyVillage } from '../hooks/useMyVillage';
import RestaurantCatalogSkeleton from '../components/RestaurantCatalogSkeleton';
import { getApiErrorMessage } from '../utils/apiError';

const SCREEN_WIDTH = Dimensions.get('window').width;
const LIST_PADDING = SPACING.screen;
const CARD_WIDTH = SCREEN_WIDTH - LIST_PADDING * 2;
const CARD_IMAGE_HEIGHT = CARD_WIDTH / 2.8;
const RESTAURANT_THUMB_WIDTH = Math.ceil(CARD_WIDTH * 2);

const SECTION_TEXT: Record<CatalogSection, {
  items: string;
  places: string;
  notFound: string;
  loadError: string;
}> = {
  FOOD: {
    items: 'блюд',
    places: 'ресторанов рядом',
    notFound: 'Рестораны не найдены',
    loadError: 'Не удалось загрузить рестораны',
  },
  BEAUTY: {
    items: 'товаров',
    places: 'магазинов рядом',
    notFound: 'Магазины пока не добавлены',
    loadError: 'Не удалось загрузить магазины',
  },
};

type RestaurantCardProps = {
  item: RestaurantCatalogItem;
  itemsLabel: string;
  cardWidth: number;
  onPress: (item: RestaurantCatalogItem) => void;
  onPressIn: (id: string) => void;
};

const RestaurantCard = memo(function RestaurantCard({
  item,
  itemsLabel,
  cardWidth,
  onPress,
  onPressIn,
}: RestaurantCardProps) {
  return (
    <TouchableOpacity
      style={[styles.card, { width: cardWidth }]}
      onPress={() => onPress(item)}
      onPressIn={() => onPressIn(item.id)}
      activeOpacity={0.85}
    >
      <View style={styles.cardImageWrapper}>
        <CachedRemoteImage
          path={item.image}
          width={RESTAURANT_THUMB_WIDTH}
          quality={82}
          style={[styles.cardImage, item.isOpen === false && styles.cardImageClosed]}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={200}
        />
        {item.isOpen === false && (
          <View style={styles.closedOverlay} />
        )}
        {item.isOpen === false && (
          <View style={styles.closedBadge}>
            <Text style={styles.closedBadgeText}>Закрыто</Text>
          </View>
        )}
        <View style={styles.countBadge}>
          <Text style={styles.countBadgeText}>{item.productCount} {itemsLabel}</Text>
        </View>
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle} numberOfLines={1}>{item.name}</Text>
        <View
          style={styles.ratingRow}
          accessible
          accessibilityLabel={
            item.rating != null
              ? `Рейтинг ${item.rating} из 5, оценок: ${item.ratingCount ?? 0}`
              : 'Пока нет оценок'
          }
        >
          {item.rating != null ? (
            <>
              <Ionicons name="star" size={13} color="#F59E0B" />
              <Text style={styles.ratingValue}>{item.rating.toFixed(1)}</Text>
              <Text style={styles.ratingCount}>· {item.ratingCount ?? 0}</Text>
            </>
          ) : (
            <Text style={styles.ratingCount}>Пока нет оценок</Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
});

export default function FoodScreen({ navigation, route }: any) {
  const queryClient = useQueryClient();
  const section: CatalogSection = route?.params?.section === 'BEAUTY' ? 'BEAUTY' : 'FOOD';
  const text = SECTION_TEXT[section];
  const { villageId } = useMyVillage();

  const {
    data: restaurants = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [...queryKeys.restaurantsCatalogSection(section), villageId ?? ''],
    queryFn: () => getRestaurantsCatalog(section, villageId),
    staleTime: 5 * 60_000,
    retry: 2,
    retryDelay: (attempt) => Math.min(1500 * 2 ** attempt, 8000),
  });

  const prefetchRestaurant = useCallback(
    (id: string) => {
      queryClient.prefetchQuery({
        queryKey: queryKeys.restaurant(id),
        queryFn: () => getRestaurantById(id),
        staleTime: 5 * 60_000,
      });
    },
    [queryClient],
  );

  const openRestaurant = useCallback(
    (item: RestaurantCatalogItem) => {
      navigation.navigate('Restaurant', { restaurantId: item.id, name: item.name });
    },
    [navigation],
  );

  const renderItem = useCallback(
    ({ item }: { item: RestaurantCatalogItem }) => (
      <RestaurantCard
        item={item}
        itemsLabel={text.items}
        cardWidth={CARD_WIDTH}
        onPress={openRestaurant}
        onPressIn={prefetchRestaurant}
      />
    ),
    [openRestaurant, prefetchRestaurant, text.items],
  );

  const keyExtractor = useCallback((item: RestaurantCatalogItem) => item.id, []);

  const errorMessage = getApiErrorMessage(error, text.loadError);

  if (isLoading && restaurants.length === 0) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <RestaurantCatalogSkeleton />
      </View>
    );
  }

  if (isError && restaurants.length === 0) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.centered}>
          <Text style={styles.errorText}>{errorMessage}</Text>
          <TouchableOpacity onPress={() => refetch()} style={styles.btn}>
            <Text style={styles.btnText}>Повторить</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <FlatList
        data={restaurants}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews
        ListHeaderComponent={
          <Text style={styles.sectionTitle}>
            {restaurants.length} {text.places}
          </Text>
        }
        ListEmptyComponent={
          <View style={styles.centered}>
            <Text style={styles.emptyText}>{text.notFound}</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  list: { padding: LIST_PADDING, paddingBottom: 100 },
  sectionTitle: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 14 },
  card: {
    backgroundColor: COLORS.card, borderRadius: 16, overflow: 'hidden',
    marginBottom: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  cardImageWrapper: { position: 'relative' },
  cardImage: { width: '100%', height: CARD_IMAGE_HEIGHT, backgroundColor: COLORS.border },
  cardImageClosed: { opacity: 0.5 },
  closedOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  closedBadge: {
    position: 'absolute', top: 8, left: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
  },
  closedBadgeText: { color: '#ffcccc', fontSize: 11, fontWeight: '700' },
  countBadge: {
    position: 'absolute', top: 8, right: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
  },
  countBadgeText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  cardBody: { padding: 10, gap: 2 },
  cardTitle: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingValue: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  ratingCount: { fontSize: 12, color: COLORS.textSecondary },
  emptyText: { fontSize: 16, color: COLORS.textSecondary },
  errorText: { color: COLORS.error },
  btn: { backgroundColor: COLORS.primary, paddingVertical: 10, paddingHorizontal: 20, borderRadius: 10 },
  btnText: { color: '#fff', fontWeight: '600' },
});
