import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Dimensions, StyleSheet, View, useColorScheme } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

let fire: (() => void) | null = null;
export function celebrate() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  fire?.();
}

const LIGHT = ['#002E5D', '#6DB33F', '#93C5FD', '#FFFFFF', '#6DB33F', '#002E5D'];
const DARK = ['#60A5FA', '#6DB33F', '#93C5FD', '#FFFFFF', '#6DB33F', '#60A5FA'];
const { width: W, height: H } = Dimensions.get('window');

function Piece({ i, run }: { i: number; run: number }) {
  const COLORS = useColorScheme() === 'dark' ? DARK : LIGHT;
  const t = useSharedValue(0);
  const x0 = W / 2 + (Math.random() - 0.5) * 60;
  const dx = (Math.random() - 0.5) * W * 1.2;
  const up = H * (0.35 + Math.random() * 0.25);
  const spin = (Math.random() - 0.5) * 1080;
  useEffect(() => {
    t.value = 0;
    t.value = withDelay(Math.random() * 120, withTiming(1, { duration: 1500 + Math.random() * 500, easing: Easing.out(Easing.quad) }));
  }, [run, t]);
  const style = useAnimatedStyle(() => {
    const p = t.value;
    const y = H * 0.75 - up * Math.sin(p * Math.PI * 0.9) + p * p * H * 0.35;
    return {
      opacity: p === 0 || p === 1 ? 0 : 1 - p * 0.6,
      transform: [{ translateX: x0 + dx * p }, { translateY: y }, { rotate: `${spin * p}deg` }],
    };
  });
  return <Animated.View style={[s.piece, { backgroundColor: COLORS[i % COLORS.length], width: i % 3 ? 8 : 12, height: i % 3 ? 14 : 6 }, style]} />;
}

function Flash({ run }: { run: number }) {
  const o = useSharedValue(0);
  useEffect(() => {
    o.value = 0.25;
    o.value = withTiming(0, { duration: 600 });
  }, [run, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#6DB33F' }, style]} />;
}

export function ConfettiLayer() {
  const [run, setRun] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    fire = () => setRun((r) => r + 1);
    return () => {
      fire = null;
    };
  }, []);
  if (run === 0) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {reduce ? <Flash run={run} /> : Array.from({ length: 60 }, (_, i) => <Piece key={`${run}-${i}`} i={i} run={run} />)}
    </View>
  );
}

const s = StyleSheet.create({ piece: { position: 'absolute', top: 0, left: 0, borderRadius: 2 } });
