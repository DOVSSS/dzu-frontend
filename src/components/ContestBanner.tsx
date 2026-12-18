import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import CachedRemoteImage from './CachedRemoteImage';
import type { ContestProgress } from '../services/contestService';

const ORANGE = '#FF6A13';
const ORANGE_SOFT = '#FFE6D5';
const PRIZE_ICONS = ['📱', '🧹', '💰'];

function ordersWord(n: number) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'заказ';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'заказа';
  return 'заказов';
}

function formatStart(iso: string) {
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

export default function ContestBanner({ contest }: { contest: ContestProgress }) {
  const { requiredOrders, done, isParticipant } = contest;
  const left = requiredOrders - done;
  const notStarted = new Date(contest.startsAt).getTime() > Date.now();
  const [aspectRatio, setAspectRatio] = useState(2.7);

  return (
    <View style={styles.wrap}>
      {contest.bannerPath ? (
        <CachedRemoteImage
          path={contest.bannerPath}
          width={1080}
          style={[styles.image, { aspectRatio }]}
          contentFit="cover"
          onLoad={e => {
            const { width, height } = e.source;
            if (width && height) setAspectRatio(width / height);
          }}
        />
      ) : (
        <View style={styles.hero}>
          <View style={styles.tag}>
            <Ionicons name="trophy" size={13} color="#fff" />
            <Text style={styles.tagText}>{contest.title}</Text>
          </View>
          <Text style={styles.heroTitle}>
            Сделайте {requiredOrders} {ordersWord(requiredOrders)}
          </Text>
          <Text style={styles.heroAccent}>и участвуйте в розыгрыше!</Text>
          <View style={styles.prizes}>
            {contest.prizes.map((prize, i) => (
              <View key={prize} style={styles.prize}>
                <Text style={styles.prizeIcon}>{PRIZE_ICONS[i] ?? '🎁'}</Text>
                <Text style={styles.prizeText}>{prize}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <View style={styles.progressCard}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressTitle}>Ваш прогресс</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {isParticipant ? 'Вы участник 🎉' : `Осталось ${left} ${ordersWord(left)}`}
            </Text>
          </View>
        </View>

        <View style={styles.steps}>
          {Array.from({ length: requiredOrders }, (_, i) => {
            const filled = i < done;
            return (
              <React.Fragment key={i}>
                {i > 0 && <View style={[styles.line, i <= done && styles.lineFilled]} />}
                <View style={[styles.dot, filled && styles.dotFilled]}>
                  {filled ? (
                    <Ionicons name="checkmark" size={16} color="#fff" />
                  ) : (
                    <Text style={styles.dotText}>{i + 1}</Text>
                  )}
                </View>
              </React.Fragment>
            );
          })}
        </View>

        <Text style={styles.hint}>
          {notStarted
            ? `Заказы из раздела «Еда» засчитываются с ${formatStart(contest.startsAt)}`
            : 'Засчитываются доставленные заказы из раздела «Еда»'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#fff',
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  image: { width: '100%' },
  hero: {
    backgroundColor: ORANGE,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 3,
    marginBottom: 8,
  },
  tagText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  heroTitle: { color: '#fff', fontSize: 20, fontWeight: '800' },
  heroAccent: { color: '#FFF3B0', fontSize: 17, fontWeight: '800', marginTop: 2 },
  prizes: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  prize: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  prizeIcon: { fontSize: 14 },
  prizeText: { fontSize: 12, fontWeight: '700', color: '#7A2E00' },
  progressCard: { padding: 14 },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  progressTitle: { fontSize: 16, fontWeight: '800', color: '#1A1A1A' },
  badge: {
    backgroundColor: ORANGE_SOFT,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: { fontSize: 12, fontWeight: '700', color: '#C2410C' },
  steps: { flexDirection: 'row', alignItems: 'center' },
  dot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: ORANGE,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotFilled: { backgroundColor: ORANGE },
  dotText: { fontSize: 13, fontWeight: '800', color: ORANGE },
  line: { flex: 1, height: 4, borderRadius: 2, backgroundColor: ORANGE_SOFT },
  lineFilled: { backgroundColor: ORANGE },
  hint: { fontSize: 12, color: '#8A8A8A', marginTop: 10 },
});
