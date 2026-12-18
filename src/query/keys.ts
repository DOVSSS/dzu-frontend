export const queryKeys = {
  restaurantsCatalog: ['restaurants', 'catalog'] as const,
  restaurantsCatalogSection: (section: string) => ['restaurants', 'catalog', section] as const,
  restaurant: (id: string) => ['restaurants', id] as const,
  settings: ['settings'] as const,
  myOrders: ['orders', 'my'] as const,
  myContest: (userId: string) => ['contest', 'me', userId] as const,
  villages: ['villages'] as const,
  myVillage: (userId: string) => ['villages', 'my', userId] as const,
  deliveryFeeAll: ['deliveryFee'] as const,
  deliveryFee: (restaurantId: string, userId: string) => ['deliveryFee', restaurantId, userId] as const,
};
