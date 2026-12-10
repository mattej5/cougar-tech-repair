alter table work_orders add column device_type text not null default 'laptop'
  check (device_type in ('laptop', 'desktop', 'phone', 'tablet', 'other'));

update work_orders set device_type = 'tablet', device_model = 'Surface Pro 9'
  where id = '10000000-0000-0000-0000-000000000004';
