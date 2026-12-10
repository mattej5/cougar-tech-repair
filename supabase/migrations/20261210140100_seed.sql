insert into technicians (id, name, is_apple_certified) values
 ('00000000-0000-0000-0000-00000000000a','Alex',false),
 ('00000000-0000-0000-0000-00000000000b','Sam',false),
 ('00000000-0000-0000-0000-00000000000c','Morgan',true);

insert into work_orders (id, customer_name, phone, email, device_make, device_model, problem, under_warranty, lane, assigned_tech_id, last_contacted_at, created_at, completed_at) values
 ('10000000-0000-0000-0000-000000000001','Priya Shah','(801) 555-0198','priya.shah@example.com','HP','Pavilion 15','RAM upgrade to 16 GB',false,'ready','00000000-0000-0000-0000-00000000000b', now() - interval '30 hours', now() - interval '30 hours', null),
 ('10000000-0000-0000-0000-000000000002','Tom Nguyen','(801) 555-0123',null,'Dell','XPS 13','Windows won''t boot',false,'contact_owner','00000000-0000-0000-0000-00000000000a', now() - interval '3 days', now() - interval '4 days', null),
 ('10000000-0000-0000-0000-000000000003','Luis Ortega',null,'luis.ortega@example.com','Lenovo','ThinkPad T14','Fan grinding, overheats',false,'in_progress','00000000-0000-0000-0000-00000000000b', now() - interval '5 hours', now() - interval '20 hours', null),
 ('10000000-0000-0000-0000-000000000004','Kenji Watanabe','(801) 555-0177',null,'Microsoft','Surface Laptop 5','Battery swap',true,'complete','00000000-0000-0000-0000-00000000000a', now() - interval '2 days', now() - interval '4 days', now() - interval '2 days'),
 ('10000000-0000-0000-0000-000000000005','Test Order','(801) 555-0198',null,'HP','Pavilion 15','Duplicate of Priya Shah',false,'ready',null, now() - interval '1 hour', now() - interval '1 hour', null);

insert into log_entries (work_order_id, technician_id, kind, note, created_at) values
 ('10000000-0000-0000-0000-000000000001',null,'contact','Checked in at front desk', now() - interval '30 hours'),
 ('10000000-0000-0000-0000-000000000002',null,'contact','Checked in at front desk', now() - interval '4 days'),
 ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000a','note','Boot loop after update. Startup repair failed twice.', now() - interval '3 days 20 hours'),
 ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000a','contact','Called Tom: asked if a clean reinstall is OK. Waiting on answer.', now() - interval '3 days'),
 ('10000000-0000-0000-0000-000000000003',null,'contact','Checked in at front desk', now() - interval '20 hours'),
 ('10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-00000000000b','note','Fan bearing worn. Replacement fan ordered.', now() - interval '6 hours'),
 ('10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-00000000000b','contact','Texted Luis the fan ETA.', now() - interval '5 hours'),
 ('10000000-0000-0000-0000-000000000004',null,'contact','Checked in at front desk', now() - interval '4 days'),
 ('10000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-00000000000a','contact','Called Kenji: ready for pickup.', now() - interval '2 days'),
 ('10000000-0000-0000-0000-000000000005',null,'contact','Checked in at front desk', now() - interval '1 hour');
