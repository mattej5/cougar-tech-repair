import { LANE_LABEL } from './rules';
import { supabase } from './supabase';
import type { Lane, LogKind, Technician, WorkOrder } from './types';

async function log(orderId: string, techId: string | null, kind: LogKind, note: string, at?: Date) {
  const row: Record<string, unknown> = { work_order_id: orderId, technician_id: techId, kind, note };
  if (at) row.created_at = at.toISOString();
  const { error } = await supabase.from('log_entries').insert(row);
  if (error) throw error;
}

async function update(id: string, patch: Partial<WorkOrder>) {
  const { error } = await supabase.from('work_orders').update(patch).eq('id', id);
  if (error) throw error;
}

export type OrderInput = Pick<
  WorkOrder,
  'customer_name' | 'phone' | 'email' | 'device_type' | 'device_make' | 'device_model' | 'serial_number' | 'problem' | 'under_warranty'
>;

export async function createOrder(input: OrderInput, me: Technician, id: string) {
  const { error } = await supabase.from('work_orders').upsert({ ...input, id, created_by: me.id }, { onConflict: 'id', ignoreDuplicates: true });
  if (error) throw error;
}

export function newId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });
}

export async function editOrder(id: string, input: OrderInput) {
  await update(id, input);
}

export function lanePatch(o: WorkOrder, to: Lane, me: Technician): Partial<WorkOrder> {
  const patch: Partial<WorkOrder> = { lane: to, completed_at: to === 'complete' ? new Date().toISOString() : null };
  if (!o.assigned_tech_id && to === 'in_progress') patch.assigned_tech_id = me.id;
  return patch;
}

export function customerUpdateText(o: WorkOrder, to: Lane, assignee: string | null) {
  const device = `${o.device_make} ${o.device_model}`;
  const first = o.customer_name.split(' ')[0];
  switch (to) {
    case 'ready':
      return `Hi ${first}, your ${device} is checked in and waiting for a technician.`;
    case 'in_progress':
      return `Hi ${first}, ${assignee ?? 'a technician'} is now working on your ${device}.`;
    case 'contact_owner':
      return `Hi ${first}, we have an update on your ${device}. Please call Cougar Tech Repair.`;
    case 'complete':
      return `Hi ${first}, your ${device} is ready for pickup at Cougar Tech Repair.`;
  }
}

export async function moveLane(o: WorkOrder, to: Lane, me: Technician, assigneeName: string | null) {
  const patch = lanePatch(o, to, me);
  await update(o.id, patch);
  await log(o.id, me.id, 'system', `Moved to ${LANE_LABEL[to]}`);
  await log(o.id, me.id, 'customer_update', customerUpdateText(o, to, assigneeName));
}

export async function addNote(o: WorkOrder, me: Technician, note: string) {
  await log(o.id, me.id, 'note', note);
}

export async function recordContact(o: WorkOrder, me: Technician, note: string, at: Date = new Date()) {
  const when = new Date(Math.max(at.getTime(), new Date(o.created_at).getTime()));
  await log(o.id, me.id, 'contact', note || 'Contacted customer', when);
}

export async function takeOver(o: WorkOrder, me: Technician, fromName: string) {
  await update(o.id, { assigned_tech_id: me.id });
  await log(o.id, me.id, 'system', `${me.name} took over from ${fromName}`);
}

export async function escalate(o: WorkOrder, me: Technician, apple: Technician) {
  await update(o.id, { apple_escalated: true, escalated_from_tech_id: me.id, assigned_tech_id: apple.id });
  await log(o.id, me.id, 'system', `Escalated to ${apple.name} (Apple-certified)`);
}

export async function logAttempt(o: WorkOrder, me: Technician, note: string, at: Date = new Date()) {
  await log(o.id, me.id, 'system', `Call attempt, no answer${note ? `: ${note}` : ''}`, at);
}

export async function cancelEscalation(o: WorkOrder, me: Technician) {
  await update(o.id, { apple_escalated: false, assigned_tech_id: me.id, escalated_from_tech_id: null });
  await log(o.id, me.id, 'system', `${me.name} cancelled the Apple escalation`);
}

export async function handBack(o: WorkOrder, me: Technician, toName: string) {
  await update(o.id, { apple_escalated: false, assigned_tech_id: o.escalated_from_tech_id, escalated_from_tech_id: null });
  await log(o.id, me.id, 'system', `Handed back to ${toName}`);
}

export async function archive(o: WorkOrder, me: Technician) {
  await update(o.id, { archived_at: new Date().toISOString() });
  await log(o.id, me.id, 'system', 'Archived');
}

export async function restore(o: WorkOrder, me: Technician) {
  await update(o.id, { archived_at: null });
  await log(o.id, me.id, 'system', 'Restored');
}

export async function markPickedUp(o: WorkOrder, me: Technician) {
  await update(o.id, { picked_up_at: new Date().toISOString() });
  await log(o.id, me.id, 'system', 'Picked up by customer');
}

export async function loadMakes(): Promise<string[]> {
  const { data, error } = await supabase.from('device_makes').select('name');
  if (error) throw error;
  return data.map((r) => r.name as string);
}

export async function rememberMake(name: string) {
  await supabase.from('device_makes').upsert({ name }, { onConflict: 'name', ignoreDuplicates: true });
}
