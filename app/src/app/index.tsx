import { Image } from 'expo-image';
import { Redirect, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useStore } from '@/lib/store';
import { C } from '@/theme';

const AVATAR = ['#002E5D', '#0F766E', '#7C2D12'];

export default function ShiftStart() {
  const { me, techs, setMe } = useStore();
  const router = useRouter();
  if (me) return <Redirect href="/board" />;
  return (
    <SafeAreaView style={s.root}>
      <View style={s.body}>
        <Image source={require('@/assets/images/logo-wordmark.png')} style={s.logo} contentFit="contain" accessibilityLabel="Cougar Tech Repair" />
        <Text style={s.h1} accessibilityRole="header">
          Who's working?
        </Text>
        {techs.map((t, i) => (
          <Pressable
            key={t.id}
            accessibilityRole="button"
            onPress={async () => {
              await setMe(t.id);
              router.replace('/board');
            }}
            style={({ pressed }) => [s.row, pressed && { transform: [{ scale: 0.98 }] }]}>
            <View style={[s.avatar, { backgroundColor: AVATAR[i % 3] }]}>
              <Text style={s.avatarText}>{t.name[0]}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{t.name}</Text>
              <Text style={s.role}>{t.is_apple_certified ? 'Apple-certified technician' : 'Technician'}</Text>
            </View>
            <Text style={s.chev}>›</Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  body: { padding: 16, paddingTop: 56, gap: 12 },
  logo: { width: '100%', height: 30, marginBottom: 40 },
  h1: { fontSize: 30, fontWeight: '800', color: C.text, marginBottom: 8 },
  row: { height: 72, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  name: { fontSize: 17, fontWeight: '700', color: C.text },
  role: { fontSize: 13, color: C.muted },
  chev: { fontSize: 26, color: '#94A3B8' },
});
