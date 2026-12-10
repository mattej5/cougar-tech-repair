alter table work_orders alter column under_warranty drop not null;
alter table work_orders alter column under_warranty drop default;
alter table work_orders add column if not exists created_by uuid references technicians(id);

create or replace function bump_last_contact() returns trigger language plpgsql as $$
begin
  if new.kind = 'contact' then
    update work_orders set last_contacted_at = greatest(coalesce(last_contacted_at, new.created_at), new.created_at)
    where id = new.work_order_id;
  end if;
  return new;
end $$;
drop trigger if exists log_bumps_contact on log_entries;
create trigger log_bumps_contact after insert on log_entries for each row execute function bump_last_contact();

create or replace function intake_log() returns trigger language plpgsql as $$
begin
  if new.created_by is not null then
    insert into log_entries (work_order_id, technician_id, kind, note, created_at)
    values (new.id, new.created_by, 'contact', 'Checked in at front desk', new.created_at);
  end if;
  return new;
end $$;
drop trigger if exists order_intake_log on work_orders;
create trigger order_intake_log after insert on work_orders for each row execute function intake_log();
