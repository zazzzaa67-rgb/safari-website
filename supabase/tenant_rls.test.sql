begin;
create extension if not exists pgtap;
select no_plan();

-- Disposable local fixtures only; never run this suite against production.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values
 ('11111111-1111-4111-8111-111111111111',null,'authenticated','authenticated','owner@test.invalid','',now(),'{}','{}',now(),now()),
 ('22222222-2222-4222-8222-222222222222',null,'authenticated','authenticated','admin@test.invalid','',now(),'{}','{}',now(),now()),
 ('33333333-3333-4333-8333-333333333333',null,'authenticated','authenticated','editor@test.invalid','',now(),'{}','{}',now(),now()),
 ('44444444-4444-4444-8444-444444444444',null,'authenticated','authenticated','staff@test.invalid','',now(),'{}','{}',now(),now()),
 ('55555555-5555-4555-8555-555555555555',null,'authenticated','authenticated','outsider@test.invalid','',now(),'{}','{}',now(),now()),
 ('66666666-6666-4666-8666-666666666666',null,'authenticated','authenticated','unconfirmed@test.invalid','',null,'{}','{}',now(),now());
insert into public.tenants(id,name,slug) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Second Travel','second-travel');

-- Bootstrap is one-time, confirmed-email-only, and service-role-only.
set local role service_role;
select set_config('request.jwt.claim.role','service_role',true);
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select throws_ok($q$select public.bootstrap_safari_owner('unconfirmed@test.invalid')$q$,'23503','bootstrap rejects unconfirmed email');
select public.bootstrap_safari_owner('owner@test.invalid');
select throws_ok($q$select public.bootstrap_safari_owner('admin@test.invalid')$q$,'23505','bootstrap cannot create a second owner');
reset role;
insert into public.tenant_memberships(tenant_id,user_id,role) values
 ((select id from public.tenants where slug='safari-travel'),'22222222-2222-4222-8222-222222222222','admin'),
 ((select id from public.tenants where slug='safari-travel'),'33333333-3333-4333-8333-333333333333','editor'),
 ((select id from public.tenants where slug='safari-travel'),'44444444-4444-4444-8444-444444444444','staff'),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','55555555-5555-4555-8555-555555555555','owner');
insert into public.tenant_domains(tenant_id,domain,verification_status,verified_at) values
 ((select id from public.tenants where slug='safari-travel'),'safari.test','verified',now()),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','second.test','verified',now());
insert into public.services(tenant_id,slug,title,is_active) values
 ((select id from public.tenants where slug='safari-travel'),'safari-service','Safari',true),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','second-service','Other',true);
insert into public.destinations(tenant_id,slug,name,is_published) values
 ((select id from public.tenants where slug='safari-travel'),'safari-destination','Safari',true),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','second-destination','Other',true);
insert into public.travel_packages(tenant_id,slug,package_type,title,is_published) values
 ((select id from public.tenants where slug='safari-travel'),'safari-package','umrah','Safari package',true),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','second-package','umrah','Other package',true);
insert into public.hotels(tenant_id,slug,name,is_published) values
 ((select id from public.tenants where slug='safari-travel'),'safari-hotel','Safari hotel',true),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','second-hotel','Other hotel',true);
insert into public.hotel_images(tenant_id,hotel_id,image_url) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',(select id from public.hotels where tenant_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),'other.jpg');
insert into public.inquiries(tenant_id,name,phone,message) values
 ((select id from public.tenants where slug='safari-travel'),'Safari customer','+201000000001','A'),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Other customer','+201000000002','B');

select ok(not has_function_privilege('anon','public.bootstrap_safari_owner(text)','EXECUTE'),'anon cannot execute bootstrap');
select ok(not has_function_privilege('authenticated','public.bootstrap_safari_owner(text)','EXECUTE'),'authenticated cannot execute bootstrap');
select ok(has_function_privilege('service_role','public.bootstrap_safari_owner(text)','EXECUTE'),'service_role can execute bootstrap');
select ok(not has_table_privilege('authenticated','public.tenant_memberships','INSERT'),'memberships have no direct insert grant');
select ok(not has_table_privilege('authenticated','public.tenant_memberships','UPDATE'),'memberships have no direct update grant');

set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',true);
select lives_ok($q$update public.services set title='Owner edited' where slug='safari-service' and tenant_id=(select id from public.tenants where slug='safari-travel')$q$,'owner can write own company content');
reset role;

set local role anon;
select set_config('request.jwt.claim.role','anon',true);
select set_config('request.jwt.claims','{"role":"anon"}',true);
select set_config('request.headers','{"host":"safari.test"}',true);
select is((select count(*) from public.services),1::bigint,'verified host sees only its active services');
select is((select count(*) from public.hotels),1::bigint,'verified host sees only its published hotels');
select is((select count(*) from public.inquiries),0::bigint,'anon cannot read inquiries');
select ok(not has_table_privilege('anon','public.inquiries','INSERT'),'anon has no direct inquiry insert grant');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claims','{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}',true);
select is((select count(*) from public.services),1::bigint,'staff reads own tenant');
select is((select count(*) from public.inquiries),1::bigint,'staff reads only own inquiries');
select throws_ok($q$insert into public.services(tenant_id,slug,title) values((select id from public.tenants where slug='safari-travel'),'staff-block','x')$q$,'42501','staff cannot write content');
select throws_ok($q$insert into public.inquiries(tenant_id,name,phone) values((select id from public.tenants where slug='safari-travel'),'No direct','+201000000099')$q$,'42501','authenticated users cannot insert inquiries');
select throws_ok($q$select public.manage_tenant_member((select id from public.tenants where slug='safari-travel'),'55555555-5555-4555-8555-555555555555','admin','active')$q$,'42501','staff cannot assign roles');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claims','{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}',true);
select lives_ok($q$update public.services set title='Editor edited' where slug='safari-service' and tenant_id=(select id from public.tenants where slug='safari-travel')$q$,'editor may write tenant content');
select throws_ok($q$insert into public.services(tenant_id,slug,title) values('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','cross-write','x')$q$,'42501','editor cannot write another tenant');
select throws_ok($q$select public.manage_tenant_member((select id from public.tenants where slug='safari-travel'),'55555555-5555-4555-8555-555555555555','admin','active')$q$,'42501','editor cannot grant admin');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',true);
select lives_ok($q$update public.services set title='Admin edited' where slug='safari-service' and tenant_id=(select id from public.tenants where slug='safari-travel')$q$,'admin can write own company content');
select is((select count(*) from public.inquiries),1::bigint,'admin can read own company inquiries');
select lives_ok($q$select public.manage_tenant_member((select id from public.tenants where slug='safari-travel'),'55555555-5555-4555-8555-555555555555','editor','active')$q$,'admin may add editor');
select throws_ok($q$select public.manage_tenant_member((select id from public.tenants where slug='safari-travel'),'55555555-5555-4555-8555-555555555555','admin','active')$q$,'42501','admin cannot grant admin');
select throws_ok($q$select public.manage_tenant_member((select id from public.tenants where slug='safari-travel'),'22222222-2222-4222-8222-222222222222','staff','active')$q$,'42501','admin cannot rewrite self');
select throws_ok($q$select public.manage_tenant_member((select id from public.tenants where slug='safari-travel'),'55555555-5555-4555-8555-555555555555','owner','active')$q$,'22023','owner cannot be assigned through member manager');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','66666666-6666-4666-8666-666666666666',true);
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claims','{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated"}',true);
select throws_ok($q$select public.manage_tenant_member((select id from public.tenants where slug='safari-travel'),'55555555-5555-4555-8555-555555555555','staff','active')$q$,'42501','non-member NULL role is rejected');
reset role;

select throws_ok($q$insert into public.hotel_images(tenant_id,hotel_id,image_url) values((select id from public.tenants where slug='safari-travel'),(select id from public.hotels where tenant_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),'bad.jpg')$q$,'23503','hotel image FK rejects cross tenant');
select throws_ok($q$insert into public.hotels(tenant_id,slug,name,destination_id) values((select id from public.tenants where slug='safari-travel'),'wrong-destination-hotel','Bad',(select id from public.destinations where slug='second-destination'))$q$,'23503','hotel destination FK rejects cross tenant');
select throws_ok($q$insert into public.package_departures(tenant_id,package_id) values((select id from public.tenants where slug='safari-travel'),(select id from public.travel_packages where slug='second-package'))$q$,'23503','departure FK rejects cross tenant package');
select throws_ok($q$insert into public.package_itinerary_days(tenant_id,package_id,day_number,title) values((select id from public.tenants where slug='safari-travel'),(select id from public.travel_packages where slug='second-package'),1,'Bad')$q$,'23503','itinerary FK rejects cross tenant package');
select throws_ok($q$insert into public.package_images(tenant_id,package_id,image_url) values((select id from public.tenants where slug='safari-travel'),(select id from public.travel_packages where slug='second-package'),'bad.jpg')$q$,'23503','package image FK rejects cross tenant package');
select throws_ok($q$insert into public.package_destinations(tenant_id,package_id,destination_id) values((select id from public.tenants where slug='safari-travel'),(select id from public.travel_packages where slug='safari-package'),(select id from public.destinations where slug='second-destination'))$q$,'23503','package-destination FK rejects cross tenant');
select throws_ok($q$insert into public.inquiries(tenant_id,name,phone,package_id) values((select id from public.tenants where slug='safari-travel'),'Bad link','+201000000003',(select id from public.travel_packages where slug='second-package'))$q$,'23503','inquiry FK rejects cross tenant package');
select throws_ok($q$insert into public.inquiries(tenant_id,name,phone,service_id) values((select id from public.tenants where slug='safari-travel'),'Bad service','+201000000004',(select id from public.services where slug='second-service'))$q$,'23503','inquiry FK rejects cross tenant service');

set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',true);
select lives_ok($q$select public.transfer_tenant_ownership((select id from public.tenants where slug='safari-travel'),'33333333-3333-4333-8333-333333333333')$q$,'owner can transfer to active member');
reset role;
select is((select role from public.tenant_memberships where tenant_id=(select id from public.tenants where slug='safari-travel') and user_id='33333333-3333-4333-8333-333333333333'),'owner','transferee becomes owner');
select is((select role from public.tenant_memberships where tenant_id=(select id from public.tenants where slug='safari-travel') and user_id='11111111-1111-4111-8111-111111111111'),'admin','former owner becomes admin');
select throws_ok($q$delete from public.tenant_memberships where tenant_id=(select id from public.tenants where slug='safari-travel') and user_id='33333333-3333-4333-8333-333333333333'$q$,'23514','last active owner cannot be deleted');

update public.tenant_memberships set status='inactive'
where tenant_id=(select id from public.tenants where slug='safari-travel') and user_id='44444444-4444-4444-8444-444444444444';
set local role authenticated;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claims','{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}',true);
select is((select count(*) from public.services),0::bigint,'inactive member loses access immediately');
reset role;

select * from finish();
rollback;

