import { api } from './api';

export interface Village {
  id: string;
  name: string;
  isCity: boolean;
}

export interface MyVillage {
  villageId: string | null;
  village: { id: string; name: string } | null;
}

export const getVillages = async (): Promise<Village[]> => {
  const response = await api.get('/villages');
  return response.data;
};

export const getMyVillage = async (): Promise<MyVillage> => {
  const response = await api.get('/users/me/village');
  return response.data;
};

export const setMyVillage = async (villageId: string | null): Promise<MyVillage> => {
  const response = await api.patch('/users/me/village', { villageId });
  return response.data;
};

export const getDeliveryFee = async (restaurantId: string): Promise<{ deliveryFee: number }> => {
  const response = await api.get('/villages/delivery-fee', { params: { restaurantId } });
  return response.data;
};
