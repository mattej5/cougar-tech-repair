create table device_makes (
  name text primary key,
  created_at timestamptz not null default now()
);
create unique index device_makes_lower on device_makes (lower(name));
alter table device_makes enable row level security;
create policy demo_all on device_makes for all to anon, authenticated using (true) with check (true);

insert into device_makes (name)
select m from unnest(array['Apple','Dell','HP','Lenovo','Microsoft','Samsung','ASUS','Acer']) m
union
select distinct device_make from work_orders
on conflict do nothing;
