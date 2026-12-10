import type React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { archive, createOrder, editOrder, type OrderInput } from '@/lib/actions';
import { useStore } from '@/lib/store';
import { C } from '@/theme';

function Field(props: { label: string; value: string; onChange: (v: string) => void; last?: boolean; multiline?: boolean; keyboard?: 'phone-pad' | 'email-address'; error?: boolean }) {
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  return (
    <Pressable onPress={() => ref.current?.focus()} accessible={false} style={[s.field, !props.last && s.fieldLine]}>
      <Text style={[s.label, props.error && { color: C.red }]}>{props.label}</Text>
      <TextInput
        ref={ref}
        value={props.value}
        onChangeText={props.onChange}
        accessibilityLabel={props.label}
        keyboardType={props.keyboard}
        autoCapitalize={props.keyboard === 'email-address' ? 'none' : 'sentences'}
        multiline={props.multiline}
        style={[s.input, props.multiline && { minHeight: 48 }]}
      />
    </Pressable>
  );
}

export default function OrderForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { orders, me, refresh } = useStore();
  const router = useRouter();
  const existing = id ? orders.find((o) => o.id === id) : undefined;
  const [f, setF] = useState<OrderInput>({
    customer_name: existing?.customer_name ?? '',
    phone: existing?.phone ?? '',
    email: existing?.email ?? '',
    device_make: existing?.device_make ?? '',
    device_model: existing?.device_model ?? '',
    serial_number: existing?.serial_number ?? '',
    problem: existing?.problem ?? '',
    under_warranty: existing?.under_warranty ?? false,
  });
  const [tried, setTried] = useState(false);
  const set = (k: keyof OrderInput) => (v: string | boolean) => setF((x) => ({ ...x, [k]: v }));

  const missing = {
    customer_name: !f.customer_name.trim(),
    contact: !f.phone?.trim() && !f.email?.trim(),
    device_make: !f.device_make.trim(),
    device_model: !f.device_model.trim(),
    problem: !f.problem.trim(),
  };
  const invalid = Object.values(missing).some(Boolean);

  const save = async () => {
    setTried(true);
    if (invalid || !me) return;
    const clean: OrderInput = {
      ...f,
      phone: f.phone?.trim() || null,
      email: f.email?.trim() || null,
      serial_number: f.serial_number?.trim() || null,
    };
    try {
      if (existing) await editOrder(existing.id, clean);
      else await createOrder(clean, me);
      await refresh();
      router.back();
    } catch (e: any) {
      Alert.alert('Could not save', e.message);
    }
  };

  const doArchive = () =>
    Alert.alert('Delete this work order?', 'It moves to History and can be restored.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await archive(existing!, me!);
          await refresh();
          router.dismissAll();
        },
      },
    ]);

  return (
    <SafeAreaView edges={['bottom']} style={s.root}>
      <View style={s.nav}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={s.navBtn}>
          <Text style={s.navText}>Cancel</Text>
        </Pressable>
        <Text style={s.title} accessibilityRole="header">
          {existing ? 'Edit work order' : 'New work order'}
        </Text>
        <Pressable onPress={save} accessibilityRole="button" style={s.navBtn}>
          <Text style={[s.navText, { fontWeight: '700' }]}>Save</Text>
        </Pressable>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
          <Text style={s.section}>CUSTOMER</Text>
          <View style={s.group}>
            <Field label="Name" value={f.customer_name} onChange={set('customer_name')} error={tried && missing.customer_name} />
            <Field label="Phone" value={f.phone ?? ''} onChange={set('phone')} keyboard="phone-pad" error={tried && missing.contact} />
            <Field label="Email" value={f.email ?? ''} onChange={set('email')} keyboard="email-address" last error={tried && missing.contact} />
          </View>
          {tried && missing.contact && <Text style={s.error}>Enter a phone number or an email.</Text>}
          <Text style={s.section}>DEVICE</Text>
          <View style={s.group}>
            <View style={[s.pair, s.fieldLine]}>
              <View style={{ flex: 1 }}>
                <Field label="Make" value={f.device_make} onChange={set('device_make')} last error={tried && missing.device_make} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Model" value={f.device_model} onChange={set('device_model')} last error={tried && missing.device_model} />
              </View>
            </View>
            <Field label="Serial number" value={f.serial_number ?? ''} onChange={set('serial_number')} />
            <Field label="Problem" value={f.problem} onChange={set('problem')} multiline last error={tried && missing.problem} />
          </View>
          <View style={[s.group, s.switchRow]}>
            <Text style={s.switchLabel}>Under warranty</Text>
            <Switch value={f.under_warranty} onValueChange={set('under_warranty')} trackColor={{ true: C.navy }} accessibilityLabel="Under warranty" />
          </View>
          {tried && invalid && !missing.contact && <Text style={s.error}>Fill in the fields marked in red.</Text>}
          {existing && (
            <Pressable onPress={doArchive} accessibilityRole="button" style={s.delete}>
              <Text style={s.deleteText}>Delete work order</Text>
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingTop: 10 },
  navBtn: { minWidth: 64, height: 44, justifyContent: 'center', paddingHorizontal: 8 },
  navText: { fontSize: 16, color: C.navy, fontWeight: '600' },
  title: { fontSize: 18, fontWeight: '800', color: C.text },
  body: { padding: 16, gap: 10, paddingBottom: 60 },
  section: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, color: C.muted, marginTop: 4 },
  group: { backgroundColor: C.card, borderRadius: 14, paddingHorizontal: 14 },
  field: { paddingVertical: 10, gap: 2 },
  fieldLine: { borderBottomWidth: 1, borderBottomColor: C.line },
  pair: { flexDirection: 'row', gap: 12 },
  label: { fontSize: 12, fontWeight: '600', color: C.muted },
  input: { fontSize: 16, color: C.text, paddingVertical: 2 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  switchLabel: { fontSize: 16, fontWeight: '600', color: C.text },
  error: { color: C.red, fontSize: 13, fontWeight: '600' },
  delete: { marginTop: 16, height: 50, borderRadius: 12, borderWidth: 1, borderColor: '#FCA5A5', backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' },
  deleteText: { color: C.red, fontSize: 16, fontWeight: '700' },
});
