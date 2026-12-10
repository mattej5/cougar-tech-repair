create type lane as enum ('ready','in_progress','contact_owner','complete');
create type log_kind as enum ('note','contact','system','customer_update');

create table technicians (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_apple_certified boolean not null default false,
  user_id uuid null
);

create table work_orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  phone text,
  email text,
  device_make text not null,
  device_model text not null,
  serial_number text,
  problem text not null,
  under_warranty boolean not null default false,
  lane lane not null default 'ready',
  assigned_tech_id uuid references technicians(id),
  apple_escalated boolean not null default false,
  escalated_from_tech_id uuid references technicians(id),
  last_contacted_at timestamptz not null default now(),
  completed_at timestamptz,
  picked_up_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint phone_or_email check (coalesce(nullif(trim(phone),''), nullif(trim(email),'')) is not null)
);

create table log_entries (
  id uuid primary key default gen_random_uuid(),
  work_order_id uuid not null references work_orders(id) on delete cascade,
  technician_id uuid references technicians(id),
  kind log_kind not null default 'note',
  note text not null,
  created_at timestamptz not null default now()
);
create index on log_entries (work_order_id, created_at desc);

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger work_orders_touch before update on work_orders for each row execute function touch_updated_at();

-- Demo app: no Auth yet, the anon key reads and writes everything. Replace with role policies when Auth lands.
alter table technicians enable row level security;
alter table work_orders enable row level security;
alter table log_entries enable row level security;
create policy demo_all on technicians for all to anon, authenticated using (true) with check (true);
create policy demo_all on work_orders for all to anon, authenticated using (true) with check (true);
create policy demo_all on log_entries for all to anon, authenticated using (true) with check (true);

alter publication supabase_realtime add table work_orders, log_entries;
