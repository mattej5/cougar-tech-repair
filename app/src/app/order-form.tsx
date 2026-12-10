import type React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { archive, createOrder, editOrder, loadMakes, newId, rememberMake, type OrderInput } from '@/lib/actions';
import { DEVICE_TYPES } from '@/lib/rules';
import { useStore } from '@/lib/store';
import type { DeviceType } from '@/lib/types';
import { SymbolView } from 'expo-symbols';
import { C } from '@/theme';

function Field(props: { label: string; value: string; onChange: (v: string) => void; last?: boolean; multiline?: boolean; keyboard?: 'phone-pad' | 'email-address'; error?: boolean }) {
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  return (
    <Pressable onPress={() => ref.current?.focus()} accessible={false} style={[s.field, !props.last && s.fieldLine]}>
      <Text maxFontSizeMultiplier={1.4} style={[s.label, props.error && { color: C.red }]}>{props.label}</Text>
      <TextInput maxFontSizeMultiplier={1.4}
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

const WARRANTY = [
  { value: 'unverified', label: 'Unverified' },
  { value: 'yes', label: 'Under warranty' },
  { value: 'no', label: 'Out of warranty' },
] as const;

function Choices<T extends string>(props: { label: string; options: readonly { value: T; label: string; icon?: string }[]; value: T | ''; onChange: (v: T) => void; error?: boolean }) {
  return (
    <View style={s.field}>
      <Text maxFontSizeMultiplier={1.4} style={[s.label, props.error && { color: C.red }]}>{props.label}</Text>
      <View style={s.choices} accessibilityRole="radiogroup" accessibilityLabel={props.label}>
        {props.options.map((o) => {
          const on = o.value === props.value;
          return (
            <Pressable
              key={o.value}
              onPress={() => props.onChange(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              style={[s.choice, on && s.choiceOn]}>
              {o.icon && <SymbolView name={o.icon as any} size={16} tintColor={on ? '#FFFFFF' : C.text} />}
              <Text maxFontSizeMultiplier={1.4} style={[s.choiceText, on && s.choiceTextOn]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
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
    device_type: existing?.device_type ?? ('' as DeviceType),
    device_make: existing?.device_make ?? '',
    device_model: existing?.device_model ?? '',
    serial_number: existing?.serial_number ?? '',
    problem: existing?.problem ?? '',
    under_warranty: existing ? existing.under_warranty : null,
  });
  const [tried, setTried] = useState(false);
  const [intakeId] = useState(newId);
  const [makes, setMakes] = useState<string[]>([]);
  const [otherMake, setOtherMake] = useState(false);
  useEffect(() => {
    loadMakes().then(setMakes).catch(() => {});
  }, []);
  const ranked = useMemo(() => {
    const uses = new Map<string, number>();
    for (const o of orders) uses.set(o.device_make.toLowerCase(), (uses.get(o.device_make.toLowerCase()) ?? 0) + 1);
    return [...makes].sort((a, b) => (uses.get(b.toLowerCase()) ?? 0) - (uses.get(a.toLowerCase()) ?? 0) || a.localeCompare(b));
  }, [makes, orders]);
  const makeOptions = [...ranked.map((m) => ({ value: m, label: m })), { value: 'Other', label: 'Other' }];
  const models = useMemo(() => {
    const seen = new Map<string, number>();
    for (const o of orders)
      if (o.device_make.toLowerCase() === f.device_make.trim().toLowerCase() && o.device_type === f.device_type)
        seen.set(o.device_model, (seen.get(o.device_model) ?? 0) + 1);
    return [...seen.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([m]) => m);
  }, [orders, f.device_make, f.device_type]);
  const makeChoice = otherMake ? 'Other' : f.device_make;
  const pickMake = (m: string) => {
    if (m === 'Other') {
      setOtherMake(true);
      setF((x) => ({ ...x, device_make: '' }));
    } else {
      setOtherMake(false);
      setF((x) => ({ ...x, device_make: m }));
    }
  };
  const set = (k: keyof OrderInput) => (v: string | boolean) => setF((x) => ({ ...x, [k]: v }));

  const missing = {
    customer_name: !f.customer_name.trim(),
    contact: !f.phone?.trim() && !f.email?.trim(),
    device_type: !f.device_type,
    device_make: !f.device_make.trim(),
    device_model: !f.device_model.trim(),
    serial_number: !f.serial_number?.trim(),
    problem: !f.problem.trim(),
  };
  const invalid = Object.values(missing).some(Boolean);

  const save = async () => {
    setTried(true);
    if (invalid || !me) return;
    const typed = f.device_make.trim();
    const canonical = makes.find((m) => m.toLowerCase() === typed.toLowerCase()) ?? typed;
    const clean: OrderInput = {
      ...f,
      device_make: canonical,
      device_model: f.device_model.trim(),
      phone: f.phone?.trim() || null,
      email: f.email?.trim() || null,
      serial_number: f.serial_number?.trim() || null,
    };
    try {
      if (!makes.includes(canonical)) await rememberMake(canonical);
      if (existing) await editOrder(existing.id, clean);
      else await createOrder(clean, me, intakeId);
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
          <Text maxFontSizeMultiplier={1.4} style={s.navText}>Cancel</Text>
        </Pressable>
        <Text maxFontSizeMultiplier={1.4} style={s.title} accessibilityRole="header">
          {existing ? 'Edit work order' : 'New work order'}
        </Text>
        <Pressable onPress={save} accessibilityRole="button" style={s.navBtn}>
          <Text maxFontSizeMultiplier={1.4} style={[s.navText, { fontWeight: '700' }]}>Save</Text>
        </Pressable>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
          <Text maxFontSizeMultiplier={1.4} style={s.section}>CUSTOMER</Text>
          <View style={s.group}>
            <Field label="Name" value={f.customer_name} onChange={set('customer_name')} error={tried && missing.customer_name} />
            <Field label="Phone" value={f.phone ?? ''} onChange={set('phone')} keyboard="phone-pad" error={tried && missing.contact} />
            <Field label="Email" value={f.email ?? ''} onChange={set('email')} keyboard="email-address" last error={tried && missing.contact} />
          </View>
          {tried && missing.contact && <Text maxFontSizeMultiplier={1.4} style={s.error}>Enter a phone number or an email.</Text>}
          <Text maxFontSizeMultiplier={1.4} style={s.section}>DEVICE</Text>
          <View style={s.group}>
            <View style={s.fieldLine}>
              <Choices label="Type" options={DEVICE_TYPES} value={f.device_type} onChange={(v) => setF((x) => ({ ...x, device_type: v }))} error={tried && missing.device_type} />
            </View>
            <View style={s.fieldLine}>
              <Choices label="Make" options={makeOptions} value={makeChoice} onChange={pickMake} error={tried && missing.device_make && !otherMake} />
            </View>
            {otherMake && <Field label="Other make" value={f.device_make} onChange={set('device_make')} error={tried && missing.device_make} />}
            <Field label="Model" value={f.device_model} onChange={set('device_model')} error={tried && missing.device_model} last={models.length > 0} />
            {models.length > 0 && (
              <View style={[s.choices, s.fieldLine, { paddingBottom: 12, paddingTop: 0 }]}>
                {models.map((m) => (
                  <Pressable key={m} onPress={() => setF((x) => ({ ...x, device_model: m }))} accessibilityRole="button" style={[s.choice, f.device_model === m && s.choiceOn]}>
                    <Text maxFontSizeMultiplier={1.4} style={[s.choiceText, f.device_model === m && s.choiceTextOn]}>{m}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            <Field label="Serial number" value={f.serial_number ?? ''} onChange={set('serial_number')} error={tried && missing.serial_number} />
            <View style={{ flexDirection: 'row', paddingTop: 10, paddingBottom: 12 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: f.serial_number === 'Unreadable' }}
                onPress={() => set('serial_number')('Unreadable')}
                style={[s.choice, f.serial_number === 'Unreadable' && s.choiceOn]}>
                <Text maxFontSizeMultiplier={1.3} style={[s.choiceText, f.serial_number === 'Unreadable' && s.choiceTextOn]}>Unreadable</Text>
              </Pressable>
            </View>
            <Field label="Problem" value={f.problem} onChange={set('problem')} multiline last error={tried && missing.problem} />
          </View>
          <View style={s.group}>
            <View style={[s.fieldLine, { borderBottomWidth: 0 }]}>
              <Choices
                label="Warranty"
                options={WARRANTY}
                value={f.under_warranty === null ? 'unverified' : f.under_warranty ? 'yes' : 'no'}
                onChange={(v) => setF((x) => ({ ...x, under_warranty: v === 'unverified' ? null : v === 'yes' }))}
              />
            </View>
          </View>
          {tried && invalid && !missing.contact && <Text maxFontSizeMultiplier={1.4} style={s.error}>Fill in the fields marked in red.</Text>}
          {existing && (
            <Pressable onPress={doArchive} accessibilityRole="button" style={s.delete}>
              <Text maxFontSizeMultiplier={1.4} style={s.deleteText}>Delete work order</Text>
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
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 6, paddingBottom: 2 },
  choice: { minHeight: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, flexDirection: 'row', alignItems: 'center', gap: 6 },
  choiceOn: { backgroundColor: C.navy, borderColor: C.navy },
  choiceText: { fontSize: 14, fontWeight: '600', color: C.text },
  choiceTextOn: { color: '#FFFFFF' },
  label: { fontSize: 12, fontWeight: '600', color: C.muted },
  input: { fontSize: 16, color: C.text, paddingVertical: 2 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  switchLabel: { fontSize: 16, fontWeight: '600', color: C.text },
  error: { color: C.red, fontSize: 13, fontWeight: '600' },
  delete: { marginTop: 16, minHeight: 50, borderRadius: 12, borderWidth: 1, borderColor: C.dangerBorder, backgroundColor: C.dangerBg, alignItems: 'center', justifyContent: 'center' },
  deleteText: { color: C.red, fontSize: 16, fontWeight: '700' },
});
