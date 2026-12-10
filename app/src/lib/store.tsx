import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { supabase } from './supabase';
import type { LogEntry, Technician, WorkOrder } from './types';

type Store = {
  ready: boolean;
  techs: Technician[];
  orders: WorkOrder[];
  me: Technician | null;
  setMe: (id: string | null) => Promise<void>;
  techName: (id: string | null) => string;
  refresh: () => Promise<void>;
  patchLocal: (id: string, patch: Partial<WorkOrder>) => void;
  logVersion: number;
};

const Ctx = createContext<Store | null>(null);
const ME_KEY = 'cougar.me';

export function StoreProvider({ children }: { children: ReactNode }) {
  const [techs, setTechs] = useState<Technician[]>([]);
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [meId, setMeId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [logVersion, setLogVersion] = useState(0);

  const refresh = useCallback(async () => {
    const [t, o] = await Promise.all([
      supabase.from('technicians').select('*').order('name'),
      supabase.from('work_orders').select('*').order('created_at', { ascending: false }),
    ]);
    if (t.data) setTechs(t.data as Technician[]);
    if (o.data) setOrders(o.data as WorkOrder[]);
  }, []);

  useEffect(() => {
    (async () => {
      const [stored] = await Promise.all([AsyncStorage.getItem(ME_KEY), refresh()]);
      setMeId(stored);
      setReady(true);
    })();
    const channel = supabase
      .channel('board')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'work_orders' }, () => refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'log_entries' }, () => setLogVersion((v) => v + 1))
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [refresh]);

  const setMe = useCallback(async (id: string | null) => {
    setMeId(id);
    if (id) await AsyncStorage.setItem(ME_KEY, id);
    else await AsyncStorage.removeItem(ME_KEY);
  }, []);

  const patchLocal = useCallback((id: string, patch: Partial<WorkOrder>) => {
    setOrders((os) => os.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  }, []);

  const value = useMemo<Store>(() => {
    const me = techs.find((t) => t.id === meId) ?? null;
    return {
      ready,
      techs,
      orders,
      me,
      setMe,
      refresh,
      patchLocal,
      logVersion,
      techName: (id) => (id ? techs.find((t) => t.id === id)?.name ?? 'Unknown' : 'Front desk'),
    };
  }, [ready, techs, orders, meId, setMe, refresh, patchLocal, logVersion]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}

export function useLog(orderId: string) {
  const { logVersion } = useStore();
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [bump, setBump] = useState(0);
  const reload = useCallback(() => setBump((b) => b + 1), []);
  useEffect(() => {
    let live = true;
    supabase
      .from('log_entries')
      .select('*')
      .eq('work_order_id', orderId)
      .order('created_at', { ascending: false })
      .then(({ data }) => live && data && setEntries(data as LogEntry[]));
    return () => {
      live = false;
    };
  }, [orderId, logVersion, bump]);
  return { entries, reload };
}

export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(Date.now());
  const ref = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    ref.current = setInterval(() => setNow(Date.now()), intervalMs);
    return () => {
      if (ref.current) clearInterval(ref.current);
    };
  }, [intervalMs]);
  return now;
}
