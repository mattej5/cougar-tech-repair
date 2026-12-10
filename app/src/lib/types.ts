export type Lane = 'ready' | 'in_progress' | 'contact_owner' | 'complete';
export type LogKind = 'note' | 'contact' | 'system' | 'customer_update';

export type DeviceType = 'laptop' | 'desktop' | 'phone' | 'tablet' | 'other';

export type Technician = { id: string; name: string; is_apple_certified: boolean; email: string | null };

export type WorkOrder = {
  id: string;
  customer_name: string;
  phone: string | null;
  email: string | null;
  device_type: DeviceType;
  device_make: string;
  device_model: string;
  serial_number: string | null;
  problem: string;
  under_warranty: boolean | null;
  lane: Lane;
  assigned_tech_id: string | null;
  apple_escalated: boolean;
  escalated_from_tech_id: string | null;
  last_contacted_at: string;
  completed_at: string | null;
  picked_up_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
};

export type LogEntry = {
  id: string;
  work_order_id: string;
  technician_id: string | null;
  kind: LogKind;
  note: string;
  created_at: string;
};
