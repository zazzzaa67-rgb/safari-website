-- Run after the forward migration in the disposable upgrade rehearsal.
do $assert_upgrade$
declare v_tenant uuid;
begin
 select id into strict v_tenant from public.tenants where slug='safari-travel';
 if not exists(select 1 from public.services where slug='legacy-upgrade-service'
   and tenant_id=v_tenant and title='Legacy service preserved') then
  raise exception 'Legacy service was not preserved and assigned to Safari';
 end if;
 if not exists(select 1 from public.destinations where slug='legacy-upgrade-destination'
   and tenant_id=v_tenant) then raise exception 'Legacy destination was lost'; end if;
 if not exists(select 1 from public.travel_packages where slug='legacy-upgrade-package'
   and tenant_id=v_tenant) then raise exception 'Legacy package was lost'; end if;
 if not exists(select 1 from public.hotels where slug='legacy-upgrade-hotel'
   and tenant_id=v_tenant) then raise exception 'Legacy hotel was lost'; end if;
 if not exists(select 1 from public.hotel_images hi join public.hotels h
   on h.tenant_id=hi.tenant_id and h.id=hi.hotel_id
   where h.slug='legacy-upgrade-hotel' and hi.image_url='legacy-upgrade-hotel-image.jpg') then
  raise exception 'Legacy hotel image relation was not preserved';
 end if;
 if not exists(select 1 from public.inquiries i
   join public.travel_packages p on p.tenant_id=i.tenant_id and p.id=i.package_id
   join public.destinations d on d.tenant_id=i.tenant_id and d.id=i.destination_id
   join public.services s on s.tenant_id=i.tenant_id and s.id=i.service_id
   where i.name='Legacy inquiry' and p.slug='legacy-upgrade-package'
     and d.slug='legacy-upgrade-destination' and s.slug='legacy-upgrade-service') then
  raise exception 'Legacy inquiry and its tenant-scoped service/package/destination relationships were not preserved';
 end if;
end $assert_upgrade$;

