alter table technicians add column if not exists email text;
update technicians set email = lower(name) || '@cougartech.example' where email is null;
create unique index if not exists technicians_email_lower on technicians (lower(email));
