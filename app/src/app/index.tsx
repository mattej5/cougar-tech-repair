import { Image } from 'expo-image';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useStore } from '@/lib/store';
import { C } from '@/theme';

export default function SignIn() {
  const dark = useColorScheme() === 'dark';
  const { me, techs, setMe } = useStore();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  if (me) return <Redirect href="/board" />;

  const submit = async (typed?: string) => {
    const e = (typed ?? email).trim().toLowerCase();
    if (!e) return;
    const t = techs.find((x) => x.email?.toLowerCase() === e);
    if (!t) return setError('No technician uses that email.');
    setError('');
    setEmail('');
    await setMe(t.id);
    router.replace('/board');
  };

  return (
    <SafeAreaView style={s.root}>
      <KeyboardAvoidingView behavior="padding" style={s.body}>
        <Image source={dark ? require('@/assets/images/logo-wordmark-dark.png') : require('@/assets/images/logo-wordmark.png')} style={s.logo} contentFit="contain" accessibilityLabel="Cougar Tech Repair" />
        <Text maxFontSizeMultiplier={1.4} style={s.h1} accessibilityRole="header">
          Sign in
        </Text>
        <TextInput
          maxFontSizeMultiplier={1.4}
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            if (error) setError('');
          }}
          onSubmitEditing={(ev) => submit(ev.nativeEvent.text)}
          placeholder="Work email"
          placeholderTextColor={C.placeholder}
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          accessibilityLabel="Work email"
          style={[s.input, !!error && s.inputError]}
        />
        {!!error && (
          <Text maxFontSizeMultiplier={1.4} style={s.error} accessibilityRole="alert">
            {error}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          onPress={() => submit()}
          style={({ pressed }) => [s.btn, pressed && { transform: [{ scale: 0.98 }] }]}>
          <Text maxFontSizeMultiplier={1.4} style={s.btnText}>Sign in</Text>
        </Pressable>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  body: { padding: 16, paddingTop: 56, gap: 12 },
  logo: { width: '100%', height: 30, marginBottom: 40 },
  h1: { fontSize: 30, fontWeight: '800', color: C.text, marginBottom: 8 },
  input: { minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, paddingHorizontal: 14, fontSize: 17, color: C.text },
  inputError: { borderColor: C.red },
  error: { fontSize: 14, color: C.red },
  btn: { minHeight: 52, borderRadius: 12, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});
