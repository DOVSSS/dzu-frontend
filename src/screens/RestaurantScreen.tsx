import React, { useState, useMemo, useCallback, memo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  View, Text, SectionList, StyleSheet, TouchableOpacity,
  ActivityIndicator, Dimensions, ScrollView, Pressable, LayoutChangeEvent,
} from 'react-native';
import CachedRemoteImage from '../components/CachedRemoteImage';
import ImageViewerModal from '../components/ImageViewerModal';
import type { Product, Category } from '../types/api.types';
import { getRestaurantById } from '../services/restaurantService';
import { queryKeys } from '../query/keys';
import { COLORS } from '../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { openInMaps } from '../utils/openInMaps';
import { useCart } from '../context/CartContext';
const SCREEN_WIDTH = Dimensions.get('window').width;
const LIST_PADDING = 16;
const COLUMN_GAP = 12;
const CARD_WIDTH = (SCREEN_WIDTH - LIST_PADDING * 2 - COLUMN_GAP) / 2;
const LIST_PADDING_TOP = 12;
const ROW_GAP = 12;
const SECTION_HEADER_HEIGHT = 40;
const CARD_BODY_HEIGHT = 66;
const VISIBLE_ROWS = 2;
const MIN_IMAGE_HEIGHT = Math.round(CARD_WIDTH * 0.8);
const MAX_IMAGE_HEIGHT = Math.round(CARD_WIDTH * 1.7);
const PRODUCT_THUMB_WIDTH = Math.ceil(CARD_WIDTH * 2);

/** Image height so that VISIBLE_ROWS rows (2×2 = 4 cards) fill the visible list area. */
function computeImageHeight(listHeight: number): number {
  if (listHeight <= 0) return MIN_IMAGE_HEIGHT;
  const available = listHeight - LIST_PADDING_TOP - SECTION_HEADER_HEIGHT - ROW_GAP * VISIBLE_ROWS;
  const cardHeight = available / VISIBLE_ROWS;
  const imageHeight = Math.floor(cardHeight - CARD_BODY_HEIGHT);
  return Math.min(MAX_IMAGE_HEIGHT, Math.max(MIN_IMAGE_HEIGHT, imageHeight));
}

const compareByName = (a: Product, b: Product) =>
  a.name.localeCompare(b.name, 'ru');

type ProductPair = {
  key: string;
  left: Product;
  right?: Product;
};

type MenuSection = {
  key: string;
  title: string;
  emoji?: string;
  data: ProductPair[];
};

function pairProducts(items: Product[]): ProductPair[] {
  const sorted = [...items].sort(compareByName);
  const pairs: ProductPair[] = [];
  for (let i = 0; i < sorted.length; i += 2) {
    const left = sorted[i];
    const right = sorted[i + 1];
    pairs.push({
      key: right ? `${left.id}-${right.id}` : left.id,
      left,
      right,
    });
  }
  return pairs;
}

type Props = {
  route: { params: { restaurantId: string; name: string } };
};

type ProductRowProps = {
  item: Product;
  cardWidth: number;
  imageHeight: number;
  qty: number;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  onImagePress: (item: Product) => void;
};

const ProductRow = memo(function ProductRow({
  item,
  cardWidth,
  imageHeight,
  qty,
  onAdd,
  onRemove,
  onImagePress,
}: ProductRowProps) {
  const unavailable = item.isAvailable === false;

  return (
    <View style={[styles.card, { width: cardWidth }, unavailable && styles.cardUnavailable]}>
      <View style={[styles.imageContainer, { height: imageHeight }]}>
        <Pressable onPress={() => onImagePress(item)} disabled={!item.image}>
          <CachedRemoteImage
            path={item.image}
            width={PRODUCT_THUMB_WIDTH}
            quality={85}
            style={[
              styles.productImage,
              { height: imageHeight },
              unavailable && styles.productImageDimmed,
            ]}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={200}
          />
        </Pressable>
        <View style={styles.priceBadge}>
          <Text style={styles.priceBadgeText}>{item.price} ₽</Text>
        </View>
        {unavailable && qty === 0 ? (
          <View style={styles.unavailableOverlay} pointerEvents="none">
            <Text style={styles.unavailableOverlayText}>Временно недоступно</Text>
          </View>
        ) : (
          <View style={styles.controlsOverlay}>
            {qty > 0 && (
              <>
                <TouchableOpacity
                  style={styles.controlBtn}
                  onPress={() => onRemove(item.id)}
                  hitSlop={8}
                  accessibilityLabel="Убрать"
                >
                  <Text style={styles.controlText}>−</Text>
                </TouchableOpacity>
                <View style={styles.qtyBadge}>
                  <Text style={styles.qtyBadgeText}>{qty}</Text>
                </View>
              </>
            )}
            {!unavailable && (
              <TouchableOpacity
                style={[styles.controlBtn, styles.controlBtnPrimary]}
                onPress={() => onAdd(item.id)}
                hitSlop={8}
                accessibilityLabel="Добавить"
              >
                <Text style={[styles.controlText, { color: '#fff' }]}>+</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
      <View style={styles.cardBody}>
        <Text style={[styles.productName, unavailable && styles.productNameMuted]} numberOfLines={1}>
          {item.name}
        </Text>
        {unavailable ? (
          <Text style={styles.unavailableCaption}>Временно недоступно</Text>
        ) : item.description ? (
          <Text style={styles.productDescription} numberOfLines={2}>{item.description}</Text>
        ) : null}
      </View>
    </View>
  );
});

type ProductGridRowProps = {
  pair: ProductPair;
  cardWidth: number;
  imageHeight: number;
  cart: Record<string, number>;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  onImagePress: (item: Product) => void;
};

const ProductGridRow = memo(function ProductGridRow({
  pair,
  cardWidth,
  imageHeight,
  cart,
  onAdd,
  onRemove,
  onImagePress,
}: ProductGridRowProps) {
  return (
    <View style={styles.productGridRow}>
      <ProductRow
        item={pair.left}
        cardWidth={cardWidth}
        imageHeight={imageHeight}
        qty={cart[pair.left.id] ?? 0}
        onAdd={onAdd}
        onRemove={onRemove}
        onImagePress={onImagePress}
      />
      {pair.right ? (
        <ProductRow
          item={pair.right}
          cardWidth={cardWidth}
          imageHeight={imageHeight}
          qty={cart[pair.right.id] ?? 0}
          onAdd={onAdd}
          onRemove={onRemove}
          onImagePress={onImagePress}
        />
      ) : (
        <View style={{ width: cardWidth }} />
      )}
    </View>
  );
});

export default function RestaurantScreen({ route }: Props) {
  const { restaurantId } = route.params;
  const {
    items: cartItems,
    restaurantId: cartRestaurantId,
    addItem,
    removeItem,
  } = useCart();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [listHeight, setListHeight] = useState(0);
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);

  const imageHeight = useMemo(() => computeImageHeight(listHeight), [listHeight]);

  const handleListLayout = useCallback((e: LayoutChangeEvent) => {
    const h = Math.round(e.nativeEvent.layout.height);
    setListHeight(prev => (prev === h ? prev : h));
  }, []);

  const openPreview = useCallback((item: Product) => setPreviewProduct(item), []);
  const closePreview = useCallback(() => setPreviewProduct(null), []);

  const {
    data: restaurantData,
    isLoading,
    isError,
  } = useQuery({
    queryKey: queryKeys.restaurant(restaurantId),
    queryFn: () => getRestaurantById(restaurantId),
    staleTime: 5 * 60_000,
  });

  const products = restaurantData?.products ?? [];
  const restaurantName = restaurantData?.name ?? route.params.name;

  const cart = useMemo(() => {
    const map: Record<string, number> = {};
    if (cartRestaurantId && cartRestaurantId !== restaurantId) return map;
    for (const line of cartItems) {
      map[line.productId] = line.quantity;
    }
    return map;
  }, [cartItems, cartRestaurantId, restaurantId]);

  const categories = useMemo(() => {
    const map = new Map<string, Category>();
    products.forEach(p => {
      if (p.category && p.categoryId) {
        map.set(p.categoryId, p.category);
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name, 'ru'),
    );
  }, [products]);

  const menuSections = useMemo((): MenuSection[] => {
    const buildSection = (
      key: string,
      title: string,
      emoji: string | undefined,
      items: Product[],
    ): MenuSection | null => {
      if (items.length === 0) return null;
      return {
        key,
        title,
        emoji,
        data: pairProducts(items),
      };
    };

    if (selectedCategory) {
      const cat = categories.find(c => c.id === selectedCategory);
      const items = products.filter(p => p.categoryId === selectedCategory);
      const section = buildSection(
        selectedCategory,
        cat?.name ?? '',
        cat?.emoji,
        items,
      );
      return section ? [section] : [];
    }

    const sections: MenuSection[] = [];
    for (const cat of categories) {
      const section = buildSection(
        cat.id,
        cat.name,
        cat.emoji,
        products.filter(p => p.categoryId === cat.id),
      );
      if (section) sections.push(section);
    }

    const withoutCategory = buildSection(
      '__uncategorized__',
      'Без категории',
      undefined,
      products.filter(p => !p.categoryId),
    );
    if (withoutCategory) sections.push(withoutCategory);

    return sections;
  }, [products, categories, selectedCategory]);

  const menuIsEmpty = menuSections.every(s => s.data.length === 0);
  const isOpen = restaurantData?.isOpen !== false;

  const addToCart = useCallback(
    (id: string) => {
      const product = products.find(p => p.id === id);
      if (!product) return;
      addItem(product, restaurantId, restaurantName);
    },
    [products, addItem, restaurantId, restaurantName],
  );
  const removeFromCart = useCallback((id: string) => {
    removeItem(id);
  }, [removeItem]);

  const renderProduct = useCallback(
    ({ item }: { item: ProductPair }) => (
      <ProductGridRow
        pair={item}
        cardWidth={CARD_WIDTH}
        imageHeight={imageHeight}
        cart={cart}
        onAdd={addToCart}
        onRemove={removeFromCart}
        onImagePress={openPreview}
      />
    ),
    [cart, imageHeight, addToCart, removeFromCart, openPreview],
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: MenuSection }) => (
      <View style={styles.sectionHeader}>
        {section.emoji ? (
          <Text style={styles.sectionEmoji}>{section.emoji}</Text>
        ) : null}
        <Text style={styles.sectionTitle}>{section.title}</Text>
      </View>
    ),
    [],
  );

  const keyExtractor = useCallback((item: ProductPair) => item.key, []);

  if (isLoading && !restaurantData) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (isError || !restaurantData) {
    return (
      <View style={styles.centered}>
        <Text style={{ color: COLORS.textSecondary }}>Ресторан не найден</Text>
      </View>
    );
  }

  const isShop = restaurantData.section === 'BEAUTY';

  return (
    <View style={styles.container}>
      <View style={styles.menuStickyHeader}>
        <View style={styles.listHeader}>
          <View style={styles.titleRow}>
            <Text style={styles.header}>{restaurantData.name}</Text>
            {restaurantData.lat != null && restaurantData.lng != null && (
              <TouchableOpacity
                style={styles.mapPin}
                onPress={() => openInMaps(restaurantData.lat!, restaurantData.lng!, restaurantData.name)}
                accessibilityRole="button"
                accessibilityLabel={`${isShop ? 'Магазин' : 'Ресторан'} ${restaurantData.name} на карте`}
              >
                <Ionicons name="location" size={22} color={COLORS.primary} />
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.subheader}>
            {products.length} {isShop ? 'товаров' : 'позиций в меню'}
          </Text>
        </View>

        {!isOpen && (
          <View style={styles.closedBanner}>
            <Text style={styles.closedBannerTitle}>{isShop ? 'Магазин закрыт' : 'Ресторан закрыт'}</Text>
            {restaurantData.openTime ? (
              <Text style={styles.closedBannerSubtitle}>
                Откроется в {restaurantData.openTime}
              </Text>
            ) : null}
          </View>
        )}

        {categories.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesContent}
          >
            <TouchableOpacity
              style={[styles.chip, !selectedCategory && styles.chipActive]}
              onPress={() => setSelectedCategory(null)}
            >
              <Text style={[styles.chipText, !selectedCategory && styles.chipTextActive]}>
                Все
              </Text>
            </TouchableOpacity>
            {categories.map(cat => (
              <TouchableOpacity
                key={cat.id}
                style={[styles.chip, selectedCategory === cat.id && styles.chipActive]}
                onPress={() => setSelectedCategory(
                  selectedCategory === cat.id ? null : cat.id
                )}
              >
                <Text style={styles.chipEmoji}>{cat.emoji}</Text>
                <Text style={[styles.chipText, selectedCategory === cat.id && styles.chipTextActive]}>
                  {cat.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>

      <SectionList
        style={styles.menuList}
        onLayout={handleListLayout}
        sections={menuSections}
        keyExtractor={keyExtractor}
        extraData={cart}
        initialNumToRender={4}
        maxToRenderPerBatch={3}
        windowSize={5}
        removeClippedSubviews
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
        renderSectionHeader={renderSectionHeader}
        ListEmptyComponent={
          menuIsEmpty ? (
            <View style={styles.centered}>
              <Text style={styles.emptyIcon}>{isShop ? '🛍️' : '🍽️'}</Text>
              <Text style={styles.emptyText}>
                {isShop
                  ? (selectedCategory ? 'Нет товаров в этой категории' : 'Товаров пока нет')
                  : (selectedCategory ? 'Нет блюд в этой категории' : 'Меню пусто')}
              </Text>
            </View>
          ) : null
        }
        renderItem={renderProduct}
      />

      <ImageViewerModal
        visible={previewProduct !== null}
        path={previewProduct?.image}
        title={previewProduct?.name}
        description={previewProduct?.description}
        onClose={closePreview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  menuList: { flex: 1 },
  list: { paddingHorizontal: LIST_PADDING, paddingTop: LIST_PADDING_TOP, paddingBottom: 100 },
  menuStickyHeader: {
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listHeader: { marginBottom: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  header: { flex: 1, fontSize: 22, fontWeight: '700', color: COLORS.text },
  mapPin: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  subheader: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  closedBanner: {
    backgroundColor: '#fff3e0',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#ffcc80',
  },
  closedBannerTitle: { fontSize: 15, fontWeight: '700', color: '#e65100' },
  closedBannerSubtitle: { fontSize: 13, color: '#bf360c', marginTop: 4 },

  categoriesContent: { gap: 8, paddingRight: 16 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1, borderColor: COLORS.border,
    backgroundColor: COLORS.card,
  },
  chipActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  chipEmoji: { fontSize: 14 },
  chipText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '500' },
  chipTextActive: { color: COLORS.primary, fontWeight: '600' },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    marginBottom: 10,
  },
  sectionEmoji: { fontSize: 18 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text },

  productGridRow: {
    flexDirection: 'row',
    gap: COLUMN_GAP,
    marginBottom: ROW_GAP,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  cardUnavailable: { opacity: 0.92 },
  productImageDimmed: { opacity: 0.55 },
  unavailableOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(255,255,255,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  unavailableOverlayText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    overflow: 'hidden',
  },
  unavailableCaption: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  productNameMuted: { color: COLORS.textMuted },
  imageContainer: {
    width: '100%',
    backgroundColor: COLORS.imagePlaceholder,
    position: 'relative',
  },
  productImage: {
    width: '100%',
    backgroundColor: COLORS.imagePlaceholder,
  },
  priceBadge: {
    position: 'absolute', bottom: 10, left: 10,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4,
  },
  priceBadgeText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  controlsOverlay: {
    position: 'absolute', bottom: 6, right: 6, zIndex: 2,
    flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  qtyBadge: {
    minWidth: 28, height: 32, borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 6,
  },
  qtyBadgeText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  cardBody: { height: CARD_BODY_HEIGHT, padding: 8, gap: 2 },
  productName: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  productDescription: { fontSize: 11, color: COLORS.textMuted, lineHeight: 15 },
  controlBtn: {
    width: 44, height: 44, borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center', alignItems: 'center',
  },
  controlBtnPrimary: { backgroundColor: COLORS.primary },
  controlText: { fontSize: 26, fontWeight: '700', color: '#fff', lineHeight: 28 },

  emptyIcon: { fontSize: 48, marginBottom: 8 },
  emptyText: { fontSize: 16, color: COLORS.textSecondary },
});