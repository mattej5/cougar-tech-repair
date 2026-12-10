import { DynamicColorIOS, Platform } from 'react-native';

const dyn = (light: string, dark: string) => (Platform.OS === 'ios' ? DynamicColorIOS({ light, dark }) : light) as string;

export const C = {
  navy: dyn('#002E5D', '#2563EB'),
  navyDark: dyn('#0B1B33', '#1E3A5F'),
  bg: dyn('#F3F5F8', '#0B1220'),
  card: dyn('#FFFFFF', '#151E2E'),
  text: dyn('#0F172A', '#F1F5F9'),
  body: dyn('#334155', '#CBD5E1'),
  muted: dyn('#475569', '#94A3B8'),
  line: dyn('#E2E8F0', '#253247'),
  border: dyn('#CBD5E1', '#334155'),
  segment: dyn('#E2E8F0', '#1E293B'),
  sky: '#93C5FD',
  red: dyn('#B42318', '#DC2626'),
  placeholder: dyn('#64748B', '#94A3B8'),
  chev: dyn('#94A3B8', '#64748B'),
  appleBorder: dyn('#FDBA74', '#9A3412'),
  handBorder: dyn('#A5B4FC', '#4338CA'),
  dangerBg: dyn('#FEF2F2', '#3B1515'),
  dangerBorder: dyn('#FCA5A5', '#7F1D1D'),
};

export const CHIP = {
  green: { bg: dyn('#DCFCE7', '#14532D'), fg: dyn('#14532D', '#BBF7D0') },
  amber: { bg: dyn('#FEF3C7', '#78350F'), fg: dyn('#78350F', '#FDE68A') },
  red: { bg: dyn('#B42318', '#DC2626'), fg: '#FFFFFF' },
  done: { bg: dyn('#F1F5F9', '#1E293B'), fg: dyn('#475569', '#CBD5E1') },
  neutral: { bg: dyn('#F1F5F9', '#1E293B'), fg: dyn('#475569', '#CBD5E1') },
  warranty: { bg: dyn('#E0E7FF', '#312E81'), fg: dyn('#3730A3', '#C7D2FE') },
  lane: { bg: dyn('#DBEAFE', '#1E3A8A'), fg: dyn('#1E3A8A', '#BFDBFE') },
  apple: { bg: dyn('#FFEDD5', '#7C2D12'), fg: dyn('#7C2D12', '#FED7AA') },
};
