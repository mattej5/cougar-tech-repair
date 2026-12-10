import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { restore } from '@/lib/actions';
import { formatSpan } from '@/lib/rules';
import { useStore } from '@/lib/store';
import { C } from '@/theme';
import { Chip } from '@/ui/Chip';

const day = (iso: string) => new Date(iso).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });

export default function History() {
  const { orders, me, refresh, techName } = useStore();
  const picked = orders.filter((o) => o.picked_up_at).sort((a, b) => +new Date(b.picked_up_at!) - +new Date(a.picked_up_at!));
  const archived = orders.filter((o) => o.archived_at).sort((a, b) => +new Date(b.archived_at!) - +new Date(a.archived_at!));

  return (
    <SafeAreaView edges={['top']} style={s.root}>
      <Text maxFontSizeMultiplier={1.4} style={s.h1} accessibilityRole="header">
        History
      </Text>
      <ScrollView contentContainerStyle={s.list}>
        <Text maxFontSizeMultiplier={1.4} style={s.section}>PICKED UP</Text>
        {picked.length === 0 && <Text maxFontSizeMultiplier={1.4} style={s.empty}>No pickups yet</Text>}
        {picked.map((o) => {
          const ms = +new Date(o.picked_up_at!) - +new Date(o.created_at);
          const onTime = ms <= 48 * 3600_000;
          return (
            <View key={o.id} style={s.row}>
              <View style={s.top}>
                <Text maxFontSizeMultiplier={1.4} style={s.name}>{o.customer_name}</Text>
                <Chip tone={onTime ? 'green' : 'amber'} label={onTime ? 'On time' : 'Over 48h'} />
              </View>
              <Text maxFontSizeMultiplier={1.4} style={s.device}>
                {o.device_make} {o.device_model} · {o.problem}
              </Text>
              <Text maxFontSizeMultiplier={1.4} style={s.meta}>
                Dropped off {day(o.created_at)} · picked up {day(o.picked_up_at!)} · {formatSpan(ms)}
              </Text>
            </View>
          );
        })}
        <Text maxFontSizeMultiplier={1.4} style={s.section}>DELETED</Text>
        {archived.length === 0 && <Text maxFontSizeMultiplier={1.4} style={s.empty}>Nothing deleted</Text>}
        {archived.map((o) => (
          <View key={o.id} style={[s.row, s.rowFlex]}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text maxFontSizeMultiplier={1.4} style={s.name}>{o.customer_name}</Text>
              <Text maxFontSizeMultiplier={1.4} style={s.device}>
                {o.device_make} {o.device_model} · {o.problem}
              </Text>
              <Text maxFontSizeMultiplier={1.4} style={s.meta}>Deleted {day(o.archived_at!)}{o.assigned_tech_id ? ` · was ${techName(o.assigned_tech_id)}'s` : ''}</Text>
            </View>
            <Pressable
              onPress={async () => {
                await restore(o, me!);
                refresh();
              }}
              accessibilityRole="button"
              style={s.restore}>
              <Text maxFontSizeMultiplier={1.4} style={s.restoreText}>Restore</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  h1: { fontSize: 28, fontWeight: '800', color: C.text, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  list: { padding: 16, paddingTop: 4, gap: 8 },
  section: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, color: C.muted, marginTop: 8 },
  row: { backgroundColor: C.card, borderRadius: 14, padding: 12, gap: 3 },
  rowFlex: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontSize: 15, fontWeight: '700', color: C.text },
  device: { fontSize: 13, color: C.body },
  meta: { fontSize: 12, color: C.muted },
  empty: { color: C.muted, fontSize: 13 },
  restore: { minHeight: 40, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: C.border, justifyContent: 'center' },
  restoreText: { fontSize: 13, fontWeight: '700', color: C.text },
});
