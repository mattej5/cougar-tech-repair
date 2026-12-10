import type { Lane, Technician, WorkOrder } from './types';

export const LANES: Lane[] = ['ready', 'in_progress', 'contact_owner', 'complete'];
export const LANE_LABEL: Record<Lane, string> = {
  ready: 'Ready',
  in_progress: 'In Progress',
  contact_owner: 'Contact Owner',
  complete: 'Complete',
};
export const LANE_SHORT: Record<Lane, string> = {
  ready: 'Ready',
  in_progress: 'In Prog',
  contact_owner: 'Contact',
  complete: 'Done',
};

const HOUR = 3600_000;

export type FollowUp = { level: 'green' | 'amber' | 'red' | 'done'; label: string; hours: number };

export function formatSpan(ms: number): string {
  const h = Math.max(0, Math.floor(ms / HOUR));
  if (h < 1) return `${Math.max(0, Math.floor(ms / 60000))}m`;
  if (h < 48) return `${h}h`;
  const d = Math.floor(h / 24);
  const rem = h % 24;
  return rem ? `${d}d ${rem}h` : `${d}d`;
}

export function followUp(o: WorkOrder, now: number): FollowUp {
  if (o.lane === 'complete') {
    const since = now - new Date(o.completed_at ?? o.updated_at).getTime();
    return { level: 'done', label: `${formatSpan(since)} since done`, hours: since / HOUR };
  }
  const ms = now - new Date(o.last_contacted_at).getTime();
  const hours = ms / HOUR;
  const level = hours < 24 ? 'green' : hours < 48 ? 'amber' : 'red';
  return { level, label: level === 'red' ? `${formatSpan(ms)} overdue` : formatSpan(ms), hours };
}

export function isOpen(o: WorkOrder) {
  return !o.archived_at && !o.picked_up_at;
}

export function canAct(o: WorkOrder, tech: Technician | null) {
  return !!tech && (!o.assigned_tech_id || o.assigned_tech_id === tech.id);
}

export function neighborLane(lane: Lane, dir: 1 | -1): Lane | null {
  const i = LANES.indexOf(lane) + dir;
  return i >= 0 && i < LANES.length ? LANES[i] : null;
}

export const DEVICE_TYPES = [
  { value: 'laptop', label: 'Laptop', icon: 'laptopcomputer' },
  { value: 'desktop', label: 'Desktop', icon: 'desktopcomputer' },
  { value: 'phone', label: 'Phone', icon: 'iphone' },
  { value: 'tablet', label: 'Tablet', icon: 'ipad' },
  { value: 'other', label: 'Other', icon: 'cpu' },
] as const;
