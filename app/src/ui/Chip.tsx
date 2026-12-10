import { StyleSheet, Text } from 'react-native';

import { CHIP } from '@/theme';

export function Chip({ tone, label, big }: { tone: keyof typeof CHIP; label: string; big?: boolean }) {
  const c = CHIP[tone];
  return <Text maxFontSizeMultiplier={1.3} style={[s.chip, big && s.big, { backgroundColor: c.bg, color: c.fg }]}>{label}</Text>;
}

const s = StyleSheet.create({
  chip: { fontSize: 11, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' },
  big: { fontSize: 12, fontWeight: '700', paddingVertical: 4, borderRadius: 8 },
});
