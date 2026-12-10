import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';

export type Mode = 'system' | 'light' | 'dark';
const KEY = 'cougar.appearance';
let current: Mode = 'system';

export const appearanceMode = () => current;

export function setAppearance(m: Mode) {
  current = m;
  Appearance.setColorScheme(m === 'system' ? 'unspecified' : m);
  AsyncStorage.setItem(KEY, m);
}

export async function loadAppearance() {
  const m = (await AsyncStorage.getItem(KEY)) as Mode | null;
  if (m && m !== 'system') {
    current = m;
    Appearance.setColorScheme(m);
  }
}
