import { api } from './api';

export type ContestProgress = {
  id: string;
  title: string;
  prizes: string[];
  startsAt: string;
  endsAt: string | null;
  requiredOrders: number;
  done: number;
  isParticipant: boolean;
  bannerPath: string | null;
};

export async function getMyContestProgress(): Promise<ContestProgress | null> {
  const { data } = await api.get<ContestProgress | ''>('/contest/me');
  return data || null;
}
