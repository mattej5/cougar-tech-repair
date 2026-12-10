import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { loadAppearance } from '@/lib/appearance';
import { StoreProvider, useStore } from '@/lib/store';
import { ConfettiLayer } from '@/ui/Confetti';
import { C } from '@/theme';

SplashScreen.preventAutoHideAsync();
loadAppearance();

function Root() {
  const { ready } = useStore();
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
      <Stack.Screen name="order-form" options={{ presentation: 'modal' }} />
    </Stack>
  );
}

export default function Layout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StoreProvider>
        <StatusBar style="auto" />
        <Root />
        <ConfettiLayer />
      </StoreProvider>
    </GestureHandlerRootView>
  );
}
