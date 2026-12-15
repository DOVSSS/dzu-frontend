import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { getMyVillage, setMyVillage } from '../services/villageService';
import { queryKeys } from '../query/keys';

export function useMyVillage() {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id ?? '';

  const query = useQuery({
    queryKey: queryKeys.myVillage(userId),
    queryFn: getMyVillage,
    enabled: !!token && !!user,
    staleTime: Infinity,
  });

  const setVillage = useCallback(
    async (villageId: string | null) => {
      const result = await setMyVillage(villageId);
      queryClient.setQueryData(queryKeys.myVillage(userId), result);
      queryClient.invalidateQueries({ queryKey: queryKeys.deliveryFeeAll });
      queryClient.invalidateQueries({ queryKey: queryKeys.restaurantsCatalog });
      return result;
    },
    [queryClient, userId],
  );

  return {
    villageId: query.data?.villageId ?? null,
    villageName: query.data?.village?.name ?? null,
    isLoaded: query.isSuccess,
    setVillage,
  };
}
