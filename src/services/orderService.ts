// src/services/orderService.ts
import { api } from './api';

export type CartItem = {
  productId: string;
  quantity: number;
};

export type OrderType = 'FOOD' | 'TAXI' | 'COURIER' | 'PICKUP' | 'DINE_IN';

export type CourierVehicleType = 'CAR' | 'PICKUP' | 'TRUCK';

export const COURIER_VEHICLE_LABELS: Record<CourierVehicleType, string> = {
  CAR: 'Легковая',
  PICKUP: 'Пикап',
  TRUCK: 'Бортовая',
};

export type CreateOrderPayload = {
  items: CartItem[];
  deliveryAddress?: string;
  comment?: string;
  deliveryLat?: number;
  deliveryLng?: number;
  pickup?: boolean;
  dineIn?: boolean;
};

export type CreateTaxiOrderPayload = {
  deliveryAddress: string;
  destinationAddress: string;
  comment?: string;
  deliveryLat?: number;
  deliveryLng?: number;
  destinationLat?: number;
  destinationLng?: number;
};

export type CreateCourierOrderPayload = {
  vehicleType: CourierVehicleType;
  outOfVillage: boolean;
  deliveryAddress: string;
  destinationAddress: string;
  comment: string;
  deliveryLat?: number;
  deliveryLng?: number;
};

export type OrderItem = {
  id: string;
  productName: string;
  productImage: string;
  quantity: number;
  price: number;
};

export type OrderRestaurant = {
  id: string;
  name: string;
  phone: string | null;
  lat?: number | null;
  lng?: number | null;
};

export type Order = {
  id: string;
  reference: string;
  status: string;
  type?: OrderType;
  total: number;
  deliveryAddress?: string;
  destinationAddress?: string | null;
  vehicleType?: CourierVehicleType | null;
  outOfVillage?: boolean;
  comment?: string;
  createdAt: string;
  rating?: number | null;
  items: OrderItem[];
  restaurants?: OrderRestaurant[];
  courierLat?: number | null;
  courierLng?: number | null;
  courier?: {
    name: string;
    phone: string;
  } | null;
};

export const createOrder = async (payload: CreateOrderPayload) => {
  const response = await api.post('/orders', payload);
  return response.data;
};

export const createTaxiOrder = async (payload: CreateTaxiOrderPayload) => {
  const response = await api.post('/orders/taxi', payload);
  return response.data;
};

export const createCourierOrder = async (payload: CreateCourierOrderPayload) => {
  const response = await api.post('/orders/courier', payload);
  return response.data;
};

// ← добавь этот метод
export const getMyOrders = async (): Promise<Order[]> => {
  const response = await api.get('/orders/my-orders');
  return response.data;
};

export const rateOrder = async (orderId: string, rating: number): Promise<Order> => {
  const response = await api.post(`/orders/${orderId}/rate`, { rating });
  return response.data;
};

export const cancelOrder = async (orderId: string): Promise<Order> => {
  const response = await api.post(`/orders/${orderId}/cancel`);
  return response.data;
};