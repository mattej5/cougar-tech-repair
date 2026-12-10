import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme } from 'react-native';
import Animated, { LinearTransition, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { moveLane, recordContact } from '@/lib/actions';
import { canAct, DEVICE_TYPES, formatSpan, isOpen, LANES, LANE_SHORT, neighborLane } from '@/lib/rules';
import { SymbolView } from 'expo-symbols';
import { useNow, useStore } from '@/lib/store';
import type { DeviceType, Lane, WorkOrder } from '@/lib/types';
import { appearanceMode, setAppearance, type Mode } from '@/lib/appearance';
import { C } from '@/theme';
import { celebrate } from '@/ui/Confetti';
import { OrderCard } from '@/ui/OrderCard';

export default function Board() {
  const dark = useColorScheme() === 'dark';
  const { orders, me, techName, setMe, patchLocal, refresh, techs } = useStore();
  const router = useRouter();
  const now = useNow();
  const [lane, setLane] = useState<Lane>('ready');
  const [aim, setAim] = useState<Lane | null>(null);
  const [q, setQ] = useState('');
  const [type, setType] = useState<DeviceType | null>(null);

  const open = useMemo(() => orders.filter(isOpen), [orders]);
  const query = q.trim().toLowerCase();
  const matches = (o: WorkOrder) =>
    !query ||
    [o.customer_name, o.phone, o.email, o.device_make, o.device_model, o.serial_number, techName(o.assigned_tech_id)]
      .filter(Boolean)
      .some((v) => v!.toLowerCase().includes(query));
  const types = DEVICE_TYPES.filter((t) => open.some((o) => o.device_type === t.value));
  const typeShown = type && types.some((t) => t.value === type) ? type : null;
  const visible = open.filter((o) => (!typeShown || o.device_type === typeShown) && (query ? matches(o) : o.lane === lane));

  const account = () => {
    const end = () => {
      setMe(null);
      router.replace('/');
    };
    const appearance = () => {
      const modes: Mode[] = ['system', 'light', 'dark'];
      const labels = modes.map((m) => (appearanceMode() === m ? '✓ ' : '') + m[0].toUpperCase() + m.slice(1));
      if (Platform.OS === 'ios')
        ActionSheetIOS.showActionSheetWithOptions({ title: 'Appearance', options: [...labels, 'Cancel'], cancelButtonIndex: 3 }, (i) => i < 3 && setAppearance(modes[i]));
      else Alert.alert('Appearance', undefined, [...modes.map((m, i) => ({ text: labels[i], onPress: () => setAppearance(m) })), { text: 'Cancel', style: 'cancel' as const }]);
    };
    if (Platform.OS === 'ios')
      ActionSheetIOS.showActionSheetWithOptions({ title: me?.name, options: ['Appearance', 'End shift', 'Cancel'], destructiveButtonIndex: 1, cancelButtonIndex: 2 }, (i) => (i === 0 ? appearance() : i === 1 && end()));
    else Alert.alert(me?.name ?? '', undefined, [{ text: 'Appearance', onPress: appearance }, { text: 'End shift', style: 'destructive', onPress: end }, { text: 'Cancel', style: 'cancel' }]);
  };

  const move = async (o: WorkOrder, dir: 1 | -1, told = false) => {
    const to = neighborLane(o.lane, dir);
    if (!to || !me) return;
    setAim(null);
    if (to === 'complete' && !told) {
      const first = o.customer_name.split(' ')[0];
      Alert.alert(`Has ${first} been told it's ready?`, undefined, [
        { text: 'Not yet', style: 'cancel' },
        ...(new Date(o.last_contacted_at) > new Date(o.created_at)
          ? [{ text: `Already recorded (${formatSpan(Date.now() - +new Date(o.last_contacted_at))} ago)`, onPress: () => move(o, dir, true) }]
          : []),
        {
          text: 'Yes, record it now',
          onPress: async () => {
            await recordContact(o, me, `Told ${first} it's ready for pickup`);
            move(o, dir, true);
          },
        },
      ]);
      return;
    }
    const assignee = !o.assigned_tech_id && to === 'in_progress' ? me.id : o.assigned_tech_id;
    patchLocal(o.id, { lane: to, assigned_tech_id: assignee, completed_at: to === 'complete' ? new Date().toISOString() : null });
    if (to === 'complete') celebrate();
    try {
      await moveLane(o, to, me, assignee ? techs.find((t) => t.id === assignee)?.name ?? null : null);
    } catch (e: any) {
      Alert.alert('Move failed', e.message);
    }
    refresh();
  };

  return (
    <SafeAreaView edges={['top']} style={s.root}>
      <View style={s.logoRow}>
        <Image source={dark ? require('@/assets/images/logo-wordmark-dark.png') : require('@/assets/images/logo-wordmark.png')} style={s.logo} contentFit="contain" accessibilityLabel="Cougar Tech Repair" />
      </View>
      <View style={s.header}>
        <Text maxFontSizeMultiplier={1.4} style={s.h1} accessibilityRole="header">
          Board
        </Text>
        <Pressable onPress={account} accessibilityRole="button" accessibilityLabel={`${me?.name}, account`} style={s.me}>
          <View style={s.meDot}>
            <Text maxFontSizeMultiplier={1.4} style={s.meDotText}>{me?.name[0]}</Text>
          </View>
          <Text maxFontSizeMultiplier={1.4} style={s.meName}>{me?.name}</Text>
        </Pressable>
      </View>
      <View style={s.search}>
        <Text maxFontSizeMultiplier={1.4} style={s.searchIcon}>⌕</Text>
        <TextInput maxFontSizeMultiplier={1.4} value={q} onChangeText={setQ} placeholder="Customer, phone or device" placeholderTextColor={C.placeholder} style={s.searchInput} accessibilityLabel="Search orders" clearButtonMode="while-editing" autoCorrect={false} />
      </View>
      {types.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.types} style={{ flexGrow: 0 }}>
          {[{ value: null, label: 'All', icon: null }, ...types].map((t) => {
            const on = typeShown === t.value;
            return (
              <Pressable
                key={t.label}
                onPress={() => setType(t.value as DeviceType | null)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={[s.type, on && s.typeOn]}>
                {t.icon && <SymbolView name={t.icon as any} size={15} tintColor={on ? '#FFFFFF' : C.text} />}
                <Text maxFontSizeMultiplier={1.3} style={[s.typeText, on && s.typeTextOn]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
      {!query && (
        <View style={s.segment} accessibilityRole="tablist">
          {LANES.map((l) => {
            const n = open.filter((o) => o.lane === l && (!typeShown || o.device_type === typeShown)).length;
            const on = l === lane;
            return (
              <Pressable
                key={l}
                onPress={() => setLane(l)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[s.tab, on && s.tabOn, aim === l && s.tabAim]}>
                <Text maxFontSizeMultiplier={1.3} style={[s.tabText, on && s.tabTextOn, aim === l && s.tabTextAim]}>{LANE_SHORT[l]} </Text>
                <Animated.Text maxFontSizeMultiplier={1.3} key={n} entering={ZoomIn.springify()} style={[s.tabText, on && s.tabTextOn, aim === l && s.tabTextAim]}>
                  ({n})
                </Animated.Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <ScrollView contentContainerStyle={s.list}>
        {visible.length === 0 && <Text maxFontSizeMultiplier={1.4} style={s.empty}>{query || typeShown ? 'No matching orders' : 'No orders in this lane'}</Text>}
        {visible.map((o) => {
          const mine = canAct(o, me);
          return (
            <Animated.View key={o.id} layout={LinearTransition}>
              <OrderCard
                order={o}
                now={now}
                assignee={o.assigned_tech_id ? techName(o.assigned_tech_id) : null}
                canMove={mine}
                canLeft={!!neighborLane(o.lane, -1)}
                canRight={!!neighborLane(o.lane, 1)}
                onPress={() => router.push(`/board/${o.id}`)}
                onMove={(dir) => move(o, dir)}
                onAim={(dir) => setAim(dir === 0 ? null : neighborLane(o.lane, dir))}
              />
            </Animated.View>
          );
        })}
      </ScrollView>
      <Pressable onPress={() => router.push('/order-form')} accessibilityRole="button" style={({ pressed }) => [s.fab, pressed && { transform: [{ scale: 0.96 }] }]}>
        <Text maxFontSizeMultiplier={1.4} style={s.fabText}>＋ New order</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  logoRow: { paddingHorizontal: 16, paddingTop: 8 },
  logo: { width: 190, height: 16 },
  header: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 },
  h1: { fontSize: 28, fontWeight: '800', color: C.text },
  me: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', gap: 8 },
  meDot: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' },
  meDotText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  meName: { fontSize: 15, fontWeight: '600', color: C.text },
  search: { marginHorizontal: 16, minHeight: 44, borderRadius: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 },
  types: { paddingHorizontal: 16, gap: 8, paddingTop: 10 },
  type: { minHeight: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', gap: 6 },
  typeOn: { backgroundColor: C.navy, borderColor: C.navy },
  typeText: { fontSize: 14, fontWeight: '600', color: C.text },
  typeTextOn: { color: '#FFFFFF' },
  searchIcon: { fontSize: 18, color: C.muted },
  searchInput: { flex: 1, fontSize: 15, color: C.text },
  segment: { flexDirection: 'row', marginHorizontal: 16, marginTop: 10, backgroundColor: C.segment, borderRadius: 12, padding: 4, gap: 4 },
  tab: { flex: 1, minHeight: 44, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: C.card },
  tabAim: { backgroundColor: C.navy },
  tabText: { fontSize: 12, fontWeight: '600', color: C.muted },
  tabTextOn: { color: C.text, fontWeight: '700' },
  tabTextAim: { color: '#fff' },
  list: { padding: 16, gap: 10, paddingBottom: 120 },
  empty: { textAlign: 'center', color: C.muted, marginTop: 40, fontSize: 15 },
  fab: { position: 'absolute', right: 16, bottom: 16, minHeight: 56, paddingHorizontal: 20, borderRadius: 28, backgroundColor: C.navy, justifyContent: 'center', shadowColor: C.navy, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
  fabText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
