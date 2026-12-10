import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, FlipInYLeft, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SymbolView, type SFSymbol } from 'expo-symbols';

import { addNote, cancelEscalation, escalate, handBack, logAttempt, markPickedUp, recordContact, takeOver } from '@/lib/actions';
import { canAct, followUp, LANE_LABEL } from '@/lib/rules';
import { useLog, useNow, useStore } from '@/lib/store';
import type { LogEntry } from '@/lib/types';
import { C, CHIP } from '@/theme';
import { Chip } from '@/ui/Chip';

const time = (iso: string) => {
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};

const KIND_PREFIX: Record<LogEntry['kind'], string> = { note: '', contact: 'Contact', system: '', customer_update: 'Customer update' };

export default function Detail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { orders, me, techs, techName, refresh } = useStore();
  const { entries, reload } = useLog(id);
  const router = useRouter();
  const now = useNow();
  const [note, setNote] = useState('');
  const [contactOpen, setContactOpen] = useState(false);
  const [contactText, setContactText] = useState('');
  const [contactAgo, setContactAgo] = useState(0);
  const [reached, setReached] = useState(true);
  const o = orders.find((x) => x.id === id);
  if (!o || !me) return null;

  const f = followUp(o, now);
  const mine = canAct(o, me);
  const isAssignee = o.assigned_tech_id === me.id;
  const apple = techs.find((t) => t.is_apple_certified);
  const lastNote = entries.find((e) => e.kind === 'note');
  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e: any) {
      Alert.alert('Could not save', e.message);
    }
    await refresh();
    reload();
  };

  const contact = () => {
    setContactText('');
    setContactAgo(0);
    setReached(true);
    setContactOpen(true);
  };
  const saveContact = () => {
    const text = contactText.trim();
    setContactOpen(false);
    const at = new Date(Date.now() - contactAgo * 60000);
    run(() => (reached ? recordContact(o, me, text, at) : logAttempt(o, me, text, at)));
  };

  const message = (via: 'sms' | 'mail') => {
    const body = `Hi ${o.customer_name.split(' ')[0]}, this is ${me.name} at Cougar Tech Repair about your ${o.device_make} ${o.device_model}: `;
    const url = via === 'sms' ? `sms:${o.phone}&body=${encodeURIComponent(body)}` : `mailto:${o.email}?subject=${encodeURIComponent('Your repair at Cougar Tech')}&body=${encodeURIComponent(body)}`;
    Linking.openURL(url).then(() =>
      Alert.alert(via === 'sms' ? 'Was the text sent?' : 'Was the email sent?', undefined, [
        { text: 'Not sent', style: 'cancel' },
        { text: 'Sent', onPress: () => run(() => recordContact(o, me, via === 'sms' ? 'Texted customer' : 'Emailed customer')) },
      ]),
    );
  };

  type Tone = 'plain' | 'go' | 'apple' | 'handoff';
  const actions: { label: string; icon: SFSymbol; tone: Tone; onPress: () => void }[] = [];
  actions.push({ label: 'Record contact', icon: 'phone.fill', tone: 'plain', onPress: contact });
  if (o.phone) actions.push({ label: 'Text', icon: 'message.fill', tone: 'plain', onPress: () => message('sms') });
  if (o.email) actions.push({ label: 'Email', icon: 'envelope.fill', tone: 'plain', onPress: () => message('mail') });
  if (o.apple_escalated && !isAssignee && o.escalated_from_tech_id === me.id)
    actions.push({ label: 'Cancel escalation', icon: 'arrow.uturn.backward.circle.fill', tone: 'handoff', onPress: () => run(() => cancelEscalation(o, me)) });
  if (!mine && !o.apple_escalated) actions.push({ label: 'Take over', icon: 'person.crop.circle.badge.checkmark', tone: 'handoff', onPress: () => run(() => takeOver(o, me, techName(o.assigned_tech_id))) });
  if (isAssignee && !o.apple_escalated && !me.is_apple_certified && apple)
    actions.push({ label: `Escalate to ${apple.name}`, icon: 'apple.logo', tone: 'apple', onPress: () => run(() => escalate(o, me, apple)) });
  if (isAssignee && o.apple_escalated && me.is_apple_certified && o.escalated_from_tech_id)
    actions.push({ label: `Hand back to ${techName(o.escalated_from_tech_id)}`, icon: 'arrow.uturn.backward.circle.fill', tone: 'handoff', onPress: () => run(() => handBack(o, me, techName(o.escalated_from_tech_id))) });
  if (o.lane === 'complete' && !o.picked_up_at) actions.push({ label: 'Mark picked up', icon: 'checkmark.circle.fill', tone: 'go', onPress: () => run(async () => { await markPickedUp(o, me); router.back(); }) });
  const TONE: Record<Tone, { bg: string; border: string; fg: string }> = {
    plain: { bg: C.card, border: C.border, fg: C.text },
    go: { bg: '#16A34A', border: '#16A34A', fg: '#FFFFFF' },
    apple: { bg: CHIP.apple.bg, border: C.appleBorder, fg: CHIP.apple.fg },
    handoff: { bg: CHIP.warranty.bg, border: C.handBorder, fg: CHIP.warranty.fg },
  };
  const ago = (min: number) => new Date(Date.now() - min * 60000);
  const WHEN = [
    { label: 'Just now', min: 0 },
    { label: '15 min ago', min: 15 },
    { label: '1 hr ago', min: 60 },
    { label: '3 hr ago', min: 180 },
  ].filter((w) => w.min === 0 || ago(w.min) > new Date(o.created_at));

  return (
    <SafeAreaView edges={['top']} style={s.root}>
      <View style={s.nav}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back to board" style={s.navBtn}>
          <Text maxFontSizeMultiplier={1.4} style={s.back}>‹</Text>
        </Pressable>
        <Text maxFontSizeMultiplier={1.4} style={s.title} accessibilityRole="header" numberOfLines={1}>
          {o.customer_name}
        </Text>
        {mine ? (
          <Pressable onPress={() => router.push(`/order-form?id=${o.id}`)} accessibilityRole="button" style={s.navBtn}>
            <Text maxFontSizeMultiplier={1.4} style={s.edit}>Edit</Text>
          </Pressable>
        ) : (
          <View style={s.navBtn} />
        )}
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.body}>
          <View style={s.card}>
            <View style={s.row}>
              <Text maxFontSizeMultiplier={1.4} style={s.device}>
                {o.device_make} {o.device_model}
              </Text>
              <Chip tone={f.level} label={f.level === 'done' ? f.label : `Contacted ${f.label}${f.level === 'red' ? '' : ' ago'}`} big />
            </View>
            <Text maxFontSizeMultiplier={1.4} style={s.problem}>{o.problem}</Text>
            <Text maxFontSizeMultiplier={1.4} style={s.contact}>{[o.phone, o.email, o.serial_number && `S/N ${o.serial_number}`].filter(Boolean).join(' · ')}</Text>
            <View style={s.chips}>
              <Chip tone="lane" label={LANE_LABEL[o.lane]} />
              {o.under_warranty === null ? <Chip tone="amber" label="Warranty unverified" /> : o.under_warranty ? <Chip tone="warranty" label="Warranty" /> : <Chip tone="neutral" label="No warranty" />}
              {o.apple_escalated && (
                <Animated.View entering={ZoomIn.springify().damping(8)}>
                  <Chip tone="apple" label="Apple" />
                </Animated.View>
              )}
              <Animated.View key={o.assigned_tech_id ?? 'none'} entering={FlipInYLeft.duration(400)}>
                <Chip tone="neutral" label={o.assigned_tech_id ? `Assigned: ${techName(o.assigned_tech_id)}` : 'Unassigned'} />
              </Animated.View>
            </View>
          </View>

          {lastNote && (
            <Animated.View key={lastNote.id} entering={FadeInDown} style={s.handoff}>
              <Text maxFontSizeMultiplier={1.4} style={s.handoffLabel}>
                LAST LEFT OFF · {techName(lastNote.technician_id).toUpperCase()} · {time(lastNote.created_at).toUpperCase()}
              </Text>
              <Text maxFontSizeMultiplier={1.4} style={s.handoffText}>{lastNote.note}</Text>
            </Animated.View>
          )}

          <View style={s.actions}>
            {actions.map((a) => (
              <Pressable
                key={a.label}
                onPress={a.onPress}
                accessibilityRole="button"
                accessibilityLabel={a.label}
                style={({ pressed }) => [s.action, { backgroundColor: TONE[a.tone].bg, borderColor: TONE[a.tone].border }, pressed && { transform: [{ scale: 0.97 }] }]}>
                <SymbolView name={a.icon} tintColor={TONE[a.tone].fg} size={18} />
                <Text maxFontSizeMultiplier={1.4} style={[s.actionText, { color: TONE[a.tone].fg }]}>{a.label}</Text>
              </Pressable>
            ))}
          </View>

          <Text maxFontSizeMultiplier={1.4} style={s.section}>LOG</Text>
          <View style={s.log}>
            {entries.map((e, i) => (
              <Animated.View key={e.id} entering={FadeInDown} style={[s.entry, i < entries.length - 1 && s.entryLine]}>
                <Text maxFontSizeMultiplier={1.4} style={s.entryMeta}>
                  {techName(e.technician_id)} · {time(e.created_at)}
                  {KIND_PREFIX[e.kind] ? ` · ${KIND_PREFIX[e.kind]}` : ''}
                </Text>
                <Text maxFontSizeMultiplier={1.4} style={[s.entryText, e.kind === 'system' && s.entrySystem]}>{e.note}</Text>
              </Animated.View>
            ))}
          </View>
        </ScrollView>
        <View style={s.composer}>
          <TextInput maxFontSizeMultiplier={1.4} value={note} onChangeText={setNote} placeholder="Add a note" placeholderTextColor={C.placeholder} accessibilityLabel="Add a note" style={s.input} multiline />
          <Pressable
            disabled={!note.trim()}
            onPress={() => run(async () => { await addNote(o, me, note.trim()); setNote(''); })}
            accessibilityRole="button"
            style={[s.add, !note.trim() && { opacity: 0.4 }]}>
            <Text maxFontSizeMultiplier={1.4} style={s.addText}>Add</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
      <Modal visible={contactOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setContactOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.sheet}>
          <View style={s.sheetNav}>
            <Pressable onPress={() => setContactOpen(false)} hitSlop={10}>
              <Text maxFontSizeMultiplier={1.4} style={s.sheetBtn}>Cancel</Text>
            </Pressable>
            <Text maxFontSizeMultiplier={1.4} style={s.sheetTitle}>Record contact</Text>
            <Pressable onPress={saveContact} hitSlop={10}>
              <Text maxFontSizeMultiplier={1.4} style={[s.sheetBtn, s.sheetSave]}>Save</Text>
            </Pressable>
          </View>
          <View style={[s.whenRow, { marginBottom: 16 }]}>
            {[
              { label: 'Reached', on: true },
              { label: 'No answer', on: false },
            ].map((r) => (
              <Pressable
                key={r.label}
                onPress={() => setReached(r.on)}
                accessibilityRole="radio"
                accessibilityState={{ selected: reached === r.on }}
                style={[s.when, reached === r.on && s.whenOn]}>
                <Text maxFontSizeMultiplier={1.4} style={[s.whenText, reached === r.on && s.whenTextOn]}>{r.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text maxFontSizeMultiplier={1.4} style={s.sheetLabel}>{reached ? `What did you tell ${o.customer_name.split(' ')[0]}?` : 'Note'}</Text>
          <TextInput maxFontSizeMultiplier={1.4}
            value={contactText}
            onChangeText={setContactText}
            multiline
            autoFocus
            textAlignVertical="top"
            style={s.sheetInput}
            accessibilityLabel={`What did you tell ${o.customer_name.split(' ')[0]}?`}
          />
          {WHEN.length > 1 && (
            <>
              <Text maxFontSizeMultiplier={1.4} style={[s.sheetLabel, { marginTop: 16 }]}>When</Text>
            <View style={s.whenRow}>
              {WHEN.map((w) => (
                <Pressable
                  key={w.min}
                  onPress={() => setContactAgo(w.min)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: contactAgo === w.min }}
                  style={[s.when, contactAgo === w.min && s.whenOn]}>
                  <Text maxFontSizeMultiplier={1.4} style={[s.whenText, contactAgo === w.min && s.whenTextOn]}>{w.label}</Text>
                </Pressable>
              ))}
            </View>
            </>
          )}
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: C.bg, padding: 16 },
  sheetNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, marginBottom: 16 },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: C.text },
  sheetBtn: { fontSize: 17, color: C.navy },
  sheetSave: { fontWeight: '700' },
  whenRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  when: { paddingHorizontal: 12, minHeight: 34, borderRadius: 17, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, justifyContent: 'center' },
  whenOn: { backgroundColor: C.navy, borderColor: C.navy },
  whenText: { fontSize: 14, fontWeight: '600', color: C.text },
  whenTextOn: { color: '#FFFFFF' },
  sheetLabel: { fontSize: 13, fontWeight: '600', color: C.muted, marginBottom: 8 },
  sheetInput: { minHeight: 160, maxHeight: 360, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 14, fontSize: 16, lineHeight: 22, color: C.text },
  root: { flex: 1, backgroundColor: C.bg },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 4 },
  navBtn: { minWidth: 52, height: 44, alignItems: 'center', justifyContent: 'center' },
  back: { fontSize: 34, color: C.navy, marginTop: -4 },
  title: { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', color: C.text },
  edit: { fontSize: 16, fontWeight: '600', color: C.navy },
  body: { padding: 16, paddingTop: 4, gap: 10 },
  card: { backgroundColor: C.card, borderRadius: 14, padding: 14, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  device: { fontSize: 15, fontWeight: '600', color: C.text, flexShrink: 1 },
  problem: { fontSize: 14, color: C.body },
  contact: { fontSize: 13, color: C.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  handoff: { backgroundColor: C.navyDark, borderRadius: 14, padding: 14, gap: 6 },
  handoffLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, color: C.sky },
  handoffText: { fontSize: 15, lineHeight: 21, color: '#fff' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flexGrow: 1, flexBasis: '46%', minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  actionText: { fontSize: 14, fontWeight: '700', color: C.text },
  section: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, color: C.muted, marginTop: 4 },
  log: { backgroundColor: C.card, borderRadius: 14, paddingHorizontal: 14 },
  entry: { paddingVertical: 10, gap: 3 },
  entryLine: { borderBottomWidth: 1, borderBottomColor: C.line },
  entryMeta: { fontSize: 12, fontWeight: '600', color: C.muted },
  entryText: { fontSize: 14, color: C.text },
  entrySystem: { color: C.muted, fontStyle: 'italic' },
  composer: { flexDirection: 'row', gap: 8, padding: 10, paddingHorizontal: 16, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line, alignItems: 'center' },
  input: { flex: 1, minHeight: 44, maxHeight: 100, borderWidth: 1, borderColor: C.border, borderRadius: 10, paddingHorizontal: 12, paddingTop: 12, fontSize: 15, color: C.text },
  add: { minHeight: 44, paddingHorizontal: 16, borderRadius: 10, backgroundColor: C.navy, justifyContent: 'center' },
  addText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
