import * as Haptics from 'expo-haptics';
import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { followUp, LANE_LABEL } from '@/lib/rules';
import type { WorkOrder } from '@/lib/types';
import { C } from '@/theme';

import { Chip } from './Chip';

const THRESHOLD = 96;

type Props = {
  order: WorkOrder;
  now: number;
  assignee: string | null;
  canMove: boolean;
  canLeft: boolean;
  canRight: boolean;
  onPress: () => void;
  onMove: (dir: 1 | -1) => void;
  onAim: (dir: 1 | -1 | 0) => void;
};

export function OrderCard({ order, now, assignee, canMove, canLeft, canRight, onPress, onMove, onAim }: Props) {
  const tx = useSharedValue(0);
  const aimed = useSharedValue(0);
  const reduce = useReducedMotion();
  const f = followUp(order, now);
  const panAt = useRef(0);
  const markPan = () => {
    panAt.current = Date.now();
  };

  const tick = (dir: 1 | -1 | 0) => {
    onAim(dir);
    if (dir !== 0) Haptics.selectionAsync();
  };
  const denied = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

  const pan = usePanGesture({
    activeOffsetX: [-14, 14],
    failOffsetY: [-12, 12],
    onActivate: () => {
      scheduleOnRN(markPan);
    },
    onUpdate: (e) => {
      const allowedDir = (e.translationX > 0 && canRight) || (e.translationX < 0 && canLeft);
      tx.value = canMove && allowedDir ? e.translationX : e.translationX * 0.2;
      const dir = canMove && allowedDir && Math.abs(e.translationX) > THRESHOLD ? (e.translationX > 0 ? 1 : -1) : 0;
      if (dir !== aimed.value) {
        aimed.value = dir;
        scheduleOnRN(tick, dir as 1 | -1 | 0);
      }
    },
    onDeactivate: (e) => {
      scheduleOnRN(markPan);
      const dir = aimed.value as 1 | -1 | 0;
      aimed.value = 0;
      if (dir !== 0) {
        tx.value = withTiming(dir * 500, { duration: 180 }, () => {
          scheduleOnRN(onMove, dir);
          tx.value = withDelay(400, withSpring(0, { reduceMotion: ReduceMotion.System }));
        });
      } else {
        if (!canMove && Math.abs(e.translationX) > 30) scheduleOnRN(denied);
        tx.value = withSpring(0, { reduceMotion: ReduceMotion.System });
        scheduleOnRN(onAim, 0);
      }
    },
  });

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { rotate: reduce ? '0deg' : `${tx.value / 40}deg` }],
  }));

  const chipTone = f.level;
  const a11y = `${order.customer_name}, ${order.device_make} ${order.device_model}, ${LANE_LABEL[order.lane]}, ${
    f.level === 'done' ? f.label : `last contact ${f.label}${f.level === 'red' ? '' : ' ago'}`
  }${assignee ? `, assigned to ${assignee}` : ', unassigned'}`;

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={style}>
        <Pressable
          onPress={() => {
            if (Date.now() - panAt.current > 350) onPress();
          }}
          accessibilityRole="button"
          accessibilityLabel={a11y}
          accessibilityActions={[
            ...(canMove && canRight ? [{ name: 'next', label: 'Move to next lane' }] : []),
            ...(canMove && canLeft ? [{ name: 'prev', label: 'Move to previous lane' }] : []),
          ]}
          onAccessibilityAction={(e) => onMove(e.nativeEvent.actionName === 'next' ? 1 : -1)}
          style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }]}>
          <View style={s.row}>
            <Text maxFontSizeMultiplier={1.4} style={s.name}>{order.customer_name}</Text>
            <Chip tone={chipTone} label={f.label} big />
          </View>
          <Text maxFontSizeMultiplier={1.4} style={s.device} numberOfLines={1}>
            {order.device_make} {order.device_model} · {order.problem}
          </Text>
          <View style={s.chips}>
            {order.under_warranty === null ? <Chip tone="amber" label="Warranty unverified" /> : order.under_warranty ? <Chip tone="warranty" label="Warranty" /> : <Chip tone="neutral" label="No warranty" />}
            {order.apple_escalated && <Chip tone="apple" label="Apple" />}
            <Chip tone="neutral" label={assignee ?? 'Unassigned'} />
          </View>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 14,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontSize: 16, fontWeight: '700', color: C.text },
  device: { fontSize: 14, color: C.body },
  chips: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
});
