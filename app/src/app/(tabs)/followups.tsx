import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { followUp, isOpen, LANE_LABEL } from '@/lib/rules';
import { useNow, useStore } from '@/lib/store';
import { C } from '@/theme';
import { Chip } from '@/ui/Chip';

export default function FollowUps() {
  const { orders, techName, techs } = useStore();
  const router = useRouter();
  const now = useNow();
  const [appleOnly, setAppleOnly] = useState(false);
  const apple = techs.find((t) => t.is_apple_certified);
  const open = orders.filter(isOpen);
  const pool = appleOnly ? open.filter((o) => o.apple_escalated) : open;
  const active = pool.filter((o) => o.lane !== 'complete').sort((a, b) => +new Date(a.last_contacted_at) - +new Date(b.last_contacted_at));
  const pickup = pool.filter((o) => o.lane === 'complete');

  const Row = ({ o }: { o: (typeof open)[number] }) => {
    const f = followUp(o, now);
    return (
      <Pressable onPress={() => router.push(`/board/${o.id}`)} accessibilityRole="button" style={s.row}>
        <View style={s.chipBox}>
          <Chip tone={f.level} label={f.label.replace(' overdue', '').replace(' since done', '')} big />
        </View>
        <View style={{ flex: 1 }}>
          <Text maxFontSizeMultiplier={1.4} style={s.name}>{o.customer_name}</Text>
          <Text maxFontSizeMultiplier={1.4} style={s.meta} numberOfLines={1}>
            {o.device_make} {o.device_model} · {LANE_LABEL[o.lane]} · {o.assigned_tech_id ? techName(o.assigned_tech_id) : 'Unassigned'}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView edges={['top']} style={s.root}>
      <Text maxFontSizeMultiplier={1.4} style={s.h1} accessibilityRole="header">
        Follow-ups
      </Text>
      <View style={s.segment}>
        {[false, true].map((v) => (
          <Pressable key={String(v)} onPress={() => setAppleOnly(v)} accessibilityRole="tab" accessibilityState={{ selected: appleOnly === v }} style={[s.tab, appleOnly === v && s.tabOn]}>
            <Text maxFontSizeMultiplier={1.4} style={[s.tabText, appleOnly === v && s.tabTextOn]}>{v ? `Apple (${apple?.name ?? 'Apple'})` : 'All open'}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={s.list}>
        {active.map((o) => (
          <Row key={o.id} o={o} />
        ))}
        {active.length === 0 && <Text maxFontSizeMultiplier={1.4} style={s.empty}>Nothing waiting on a call</Text>}
        {pickup.length > 0 && <Text maxFontSizeMultiplier={1.4} style={s.section}>READY FOR PICKUP</Text>}
        {pickup.map((o) => (
          <Row key={o.id} o={o} />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  h1: { fontSize: 28, fontWeight: '800', color: C.text, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  segment: { flexDirection: 'row', marginHorizontal: 16, backgroundColor: C.segment, borderRadius: 12, padding: 4, gap: 4 },
  tab: { flex: 1, minHeight: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: C.card },
  tabText: { fontSize: 13, fontWeight: '600', color: C.muted },
  tabTextOn: { color: C.text, fontWeight: '700' },
  list: { padding: 16, gap: 8 },
  row: { backgroundColor: C.card, borderRadius: 14, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  chipBox: { minWidth: 70, alignItems: 'center' },
  name: { fontSize: 15, fontWeight: '700', color: C.text },
  meta: { fontSize: 12, color: C.muted },
  section: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, color: C.muted, marginTop: 12 },
  empty: { color: C.muted, textAlign: 'center', marginTop: 24 },
});
