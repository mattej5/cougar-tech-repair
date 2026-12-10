import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { SymbolView } from 'expo-symbols';

import { followUp, isOpen } from '@/lib/rules';
import { useNow, useStore } from '@/lib/store';
import { C } from '@/theme';

export default function TabsLayout() {
  const { me, orders } = useStore();
  const now = useNow();
  if (!me) return <Redirect href="/" />;
  const overdue = orders.filter((o) => isOpen(o) && followUp(o, now).level === 'red').length;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: C.navy, tabBarInactiveTintColor: C.muted, tabBarStyle: { backgroundColor: C.card, borderTopColor: C.line }, tabBarAllowFontScaling: false }}>
      <Tabs.Screen
        name="board"
        options={{ title: 'Board', tabBarIcon: ({ color }) => <SymbolView name="rectangle.split.3x1" tintColor={color} size={24} /> }}
      />
      <Tabs.Screen
        name="followups"
        options={{
          title: 'Follow-ups',
          tabBarBadge: overdue || undefined,
          tabBarBadgeStyle: { backgroundColor: C.red },
          tabBarIcon: ({ color }) => <SymbolView name="clock" tintColor={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="history"
        options={{ title: 'History', tabBarIcon: ({ color }) => <SymbolView name="clock.arrow.circlepath" tintColor={color} size={24} /> }}
      />
    </Tabs>
  );
}
