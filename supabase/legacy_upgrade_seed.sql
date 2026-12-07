-- Run only in a disposable local database after the legacy migration and
-- before the multi-tenant migration. These values are test fixtures.
insert into public.services(slug,title,is_active) values
 ('legacy-upgrade-service','Legacy service preserved',true);
insert into public.destinations(slug,name,is_published) values
 ('legacy-upgrade-destination','Legacy destination preserved',true);
insert into public.travel_packages(slug,package_type,title,is_published) values
 ('legacy-upgrade-package','umrah','Legacy package preserved',true);
insert into public.hotels(slug,name,is_published) values
 ('legacy-upgrade-hotel','Legacy hotel preserved',true);
insert into public.hotel_images(hotel_id,image_url)
select id,'legacy-upgrade-hotel-image.jpg' from public.hotels where slug='legacy-upgrade-hotel';
insert into public.inquiries(name,phone,service_slug,package_id,destination_id,message)
select 'Legacy inquiry','+201000000010','legacy-upgrade-service',p.id,d.id,'Preserve this row'
from public.travel_packages p cross join public.destinations d
where p.slug='legacy-upgrade-package' and d.slug='legacy-upgrade-destination';

