"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveMembership } from "@/lib/server/admin-context";
import { publicTenantContentTag } from "@/lib/server/cache-tags";

const packageTypes = new Set(["hajj", "umrah", "domestic_trip", "visa"]);
const currencies = new Set(["EGP", "SAR", "AED", "USD", "EUR"]);

function value(formData: FormData, name: string, max: number) {
  return String(formData.get(name) ?? "").trim().slice(0, max);
}

export async function createProgramSection(formData: FormData) {
  const tenantId = value(formData, "tenant_id", 36);
  const { supabase, membership } = await requireActiveMembership(tenantId, ["owner", "admin", "editor"]);
  if (!membership) redirect("/admin/programs?error=permission");
  const name = value(formData, "section_name", 100);
  const type = value(formData, "section_type", 40);
  if (name.length < 1 || !packageTypes.has(type)) redirect("/admin/programs?error=section-validation");
  const { error } = await supabase.from("package_sections").insert({ tenant_id: tenantId, package_type: type, name });
  if (error) redirect("/admin/programs?error=section-save");
  revalidatePath("/admin/programs"); updateTag(publicTenantContentTag(tenantId)); revalidatePath("/");
  redirect("/admin/programs?sectionCreated=1");
}

export async function deleteProgramSection(formData: FormData) {
  const tenantId = value(formData, "tenant_id", 36);
  const sectionId = value(formData, "section_id", 36);
  const { supabase, membership } = await requireActiveMembership(tenantId, ["owner", "admin", "editor"]);
  if (!membership) redirect("/admin/programs?error=permission");
  const { error } = await supabase.from("package_sections").delete().eq("tenant_id", tenantId).eq("id", sectionId);
  if (error) redirect("/admin/programs?error=section-delete");
  revalidatePath("/admin/programs"); updateTag(publicTenantContentTag(tenantId)); revalidatePath("/");
  redirect("/admin/programs?sectionDeleted=1");
}

async function validSection(supabase: Awaited<ReturnType<typeof requireActiveMembership>>["supabase"], tenantId: string, sectionId: string, type: string) {
  if (!sectionId) return null;
  const { data } = await supabase.from("package_sections").select("id").eq("tenant_id", tenantId).eq("id", sectionId).eq("package_type", type).maybeSingle();
  return data?.id ?? false;
}

function slugify(title: string) {
  const base = title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${base || "program"}-${randomUUID().slice(0, 8)}`;
}

function listFromTextarea(raw: string) {
  return raw.split(/\r?\n/).map((line) => line.trim().slice(0, 180)).filter(Boolean).slice(0, 30);
}

const occupancyTypes = ["double", "triple", "quadruple"] as const;

function parseRoomPrices(formData: FormData) {
  const entries = occupancyTypes.flatMap((occupancyType) => {
    const raw = value(formData, `room_price_${occupancyType}`, 30);
    if (!raw) return [];
    const price = Number(raw);
    if (!Number.isFinite(price) || price < 0 || price > 1_000_000_000) return [{ occupancyType, price: Number.NaN }];
    return [{ occupancyType, price }];
  });
  return entries.some((entry) => !Number.isFinite(entry.price)) ? null : entries;
}

async function saveRoomPrices(
  supabase: Awaited<ReturnType<typeof requireActiveMembership>>["supabase"],
  tenantId: string,
  programId: string,
  currency: string,
  roomPrices: NonNullable<ReturnType<typeof parseRoomPrices>>,
) {
  if (roomPrices.length) {
    const { error } = await supabase.from("package_room_prices").upsert(
      roomPrices.map(({ occupancyType, price }) => ({
        tenant_id: tenantId,
        package_id: programId,
        occupancy_type: occupancyType,
        price,
        currency,
      })),
      { onConflict: "tenant_id,package_id,occupancy_type" },
    );
    if (error) return error;
  }
  for (const occupancyType of occupancyTypes) {
    if (roomPrices.some((roomPrice) => roomPrice.occupancyType === occupancyType)) continue;
    const { error } = await supabase.from("package_room_prices").delete()
      .eq("tenant_id", tenantId).eq("package_id", programId).eq("occupancy_type", occupancyType);
    if (error) return error;
  }
  return null;
}

function validDate(raw: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const date = new Date(`${raw}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === raw;
}

async function authorizeProgramChild(formData: FormData) {
  const tenantId = value(formData, "tenant_id", 36);
  const programId = value(formData, "program_id", 36);
  const { supabase, membership } = await requireActiveMembership(tenantId, ["owner", "admin", "editor"]);
  if (!membership) redirect("/admin/programs?error=permission");
  const { data: program } = await supabase.from("travel_packages").select("id")
    .eq("tenant_id", tenantId).eq("id", programId).maybeSingle();
  if (!program) redirect("/admin/programs?error=program-missing");
  return { supabase, tenantId, programId };
}

export async function addProgramDeparture(formData: FormData) {
  const { supabase, tenantId, programId } = await authorizeProgramChild(formData);
  const departure = value(formData, "departure_date", 10);
  const returning = value(formData, "return_date", 10);
  const rawPrice = value(formData, "price", 30);
  const rawSeats = value(formData, "seats_available", 8);
  const price = rawPrice ? Number(rawPrice) : null;
  const seats = rawSeats ? Number(rawSeats) : null;
  const currency = value(formData, "currency", 3);
  if (!validDate(departure) || (returning && (!validDate(returning) || returning < departure))
    || (price !== null && (!Number.isFinite(price) || price < 0))
    || (seats !== null && (!Number.isInteger(seats) || seats < 0)) || !currencies.has(currency)) {
    redirect("/admin/programs?error=departure-validation");
  }
  const { error } = await supabase.from("package_departures").insert({
    tenant_id: tenantId, package_id: programId, departure_date: departure,
    return_date: returning || null, price, currency, seats_available: seats,
    is_open: formData.get("is_open") === "on", notes: value(formData, "notes", 500),
  });
  if (error) redirect("/admin/programs?error=departure-save");
  revalidatePath("/admin/programs"); updateTag(publicTenantContentTag(tenantId)); revalidatePath("/");
  redirect("/admin/programs?departure=1");
}

export async function deleteProgramDeparture(formData: FormData) {
  const { supabase, tenantId, programId } = await authorizeProgramChild(formData);
  const departureId = value(formData, "departure_id", 36);
  const { error } = await supabase.from("package_departures").delete()
    .eq("tenant_id", tenantId).eq("package_id", programId).eq("id", departureId);
  if (error) redirect("/admin/programs?error=departure-delete");
  revalidatePath("/admin/programs"); updateTag(publicTenantContentTag(tenantId)); revalidatePath("/");
  redirect("/admin/programs?departureDeleted=1");
}

export async function addItineraryDay(formData: FormData) {
  const { supabase, tenantId, programId } = await authorizeProgramChild(formData);
  const rawDay = value(formData, "day_number", 4);
  const day = Number(rawDay);
  const title = value(formData, "day_title", 160);
  if (!Number.isInteger(day) || day < 1 || day > 365 || title.length < 2) redirect("/admin/programs?error=itinerary-validation");
  const { error } = await supabase.from("package_itinerary_days").insert({
    tenant_id: tenantId, package_id: programId, day_number: day,
    title, description: value(formData, "day_description", 1500),
  });
  if (error) redirect("/admin/programs?error=itinerary-save");
  revalidatePath("/admin/programs"); updateTag(publicTenantContentTag(tenantId)); revalidatePath("/");
  redirect("/admin/programs?itinerary=1");
}

export async function deleteItineraryDay(formData: FormData) {
  const { supabase, tenantId, programId } = await authorizeProgramChild(formData);
  const dayId = value(formData, "day_id", 36);
  const { error } = await supabase.from("package_itinerary_days").delete()
    .eq("tenant_id", tenantId).eq("package_id", programId).eq("id", dayId);
  if (error) redirect("/admin/programs?error=itinerary-delete");
  revalidatePath("/admin/programs"); updateTag(publicTenantContentTag(tenantId)); revalidatePath("/");
  redirect("/admin/programs?itineraryDeleted=1");
}

export async function createProgram(formData: FormData) {
  const tenantId = value(formData, "tenant_id", 36);
  const { supabase, membership } = await requireActiveMembership(tenantId, ["owner", "admin", "editor"]);
  if (!membership) redirect("/admin/programs?error=permission");

  const title = value(formData, "title", 160);
  const type = value(formData, "package_type", 40);
  const sectionId = await validSection(supabase, tenantId, value(formData, "section_id", 36), type);
  const summary = value(formData, "summary", 500);
  const description = value(formData, "description", 5000);
  const currency = value(formData, "currency", 3);
  const rawPrice = value(formData, "price_from", 30);
  const rawDuration = value(formData, "duration_days", 5);
  const price = rawPrice ? Number(rawPrice) : null;
  const duration = rawDuration ? Number(rawDuration) : null;
  const roomPrices = parseRoomPrices(formData);
  const visaProcessingDaysRaw = value(formData, "visa_processing_days", 4);
  const visaProcessingDays = visaProcessingDaysRaw ? Number(visaProcessingDaysRaw) : null;
  if (title.length < 3 || !packageTypes.has(type) || sectionId === false || !currencies.has(currency)
    || (price !== null && (!Number.isFinite(price) || price < 0 || price > 1_000_000_000))
    || (duration !== null && (!Number.isInteger(duration) || duration < 1 || duration > 365))
    || (visaProcessingDays !== null && (!Number.isInteger(visaProcessingDays) || visaProcessingDays < 1 || visaProcessingDays > 365))
    || !roomPrices) {
    redirect("/admin/programs?error=validation");
  }

  const { data: createdProgram, error } = await supabase.from("travel_packages").insert({
    tenant_id: tenantId,
    slug: slugify(title),
    package_type: type,
    section_id: sectionId,
    title,
    summary,
    description,
    price_from: price,
    currency,
    duration_days: duration,
    duration_nights: duration === null ? null : Math.max(0, duration - 1),
    included_items: listFromTextarea(value(formData, "included_items", 5000)),
    excluded_items: listFromTextarea(value(formData, "excluded_items", 5000)),
    makkah_hotel_name: value(formData, "makkah_hotel_name", 180),
    madinah_hotel_name: value(formData, "madinah_hotel_name", 180),
    visa_country: value(formData, "visa_country", 120),
    visa_type: value(formData, "visa_type", 120),
    visa_processing_days: visaProcessingDays,
    visa_requirements: listFromTextarea(value(formData, "visa_requirements", 5000)),
    is_published: formData.get("is_published") === "on",
    is_featured: formData.get("is_featured") === "on",
  }).select("id").single();
  if (error) redirect("/admin/programs?error=save");
  const roomPriceError = await saveRoomPrices(supabase, tenantId, createdProgram.id, currency, roomPrices);
  if (roomPriceError) {
    await supabase.from("travel_packages").delete().eq("tenant_id", tenantId).eq("id", createdProgram.id);
    redirect("/admin/programs?error=room-prices-save");
  }
  revalidatePath("/admin/programs");
  updateTag(publicTenantContentTag(tenantId));
  revalidatePath("/");
  redirect("/admin/programs?created=1");
}

export async function setProgramPublished(formData: FormData) {
  const tenantId = value(formData, "tenant_id", 36);
  const programId = value(formData, "program_id", 36);
  const published = formData.get("is_published") === "true";
  const { supabase, membership } = await requireActiveMembership(tenantId, ["owner", "admin", "editor"]);
  if (!membership) return;
  await supabase.from("travel_packages").update({ is_published: published }).eq("tenant_id", tenantId).eq("id", programId);
  revalidatePath("/admin/programs");
  updateTag(publicTenantContentTag(tenantId));
  revalidatePath("/");
}

export async function updateProgram(formData: FormData) {
  const tenantId = value(formData, "tenant_id", 36);
  const programId = value(formData, "program_id", 36);
  const { supabase, membership } = await requireActiveMembership(tenantId, ["owner", "admin", "editor"]);
  if (!membership) redirect("/admin/programs?error=permission");

  const title = value(formData, "title", 160);
  const type = value(formData, "package_type", 40);
  const sectionId = await validSection(supabase, tenantId, value(formData, "section_id", 36), type);
  const summary = value(formData, "summary", 500);
  const description = value(formData, "description", 5000);
  const currency = value(formData, "currency", 3);
  const rawPrice = value(formData, "price_from", 30);
  const rawDuration = value(formData, "duration_days", 5);
  const price = rawPrice ? Number(rawPrice) : null;
  const duration = rawDuration ? Number(rawDuration) : null;
  const roomPrices = parseRoomPrices(formData);
  const visaProcessingDaysRaw = value(formData, "visa_processing_days", 4);
  const visaProcessingDays = visaProcessingDaysRaw ? Number(visaProcessingDaysRaw) : null;
  if (title.length < 3 || !packageTypes.has(type) || sectionId === false || !currencies.has(currency)
    || (price !== null && (!Number.isFinite(price) || price < 0 || price > 1_000_000_000))
    || (duration !== null && (!Number.isInteger(duration) || duration < 1 || duration > 365))
    || (visaProcessingDays !== null && (!Number.isInteger(visaProcessingDays) || visaProcessingDays < 1 || visaProcessingDays > 365))
    || !roomPrices) {
    redirect("/admin/programs?error=validation");
  }

  const { error } = await supabase.from("travel_packages").update({
    package_type: type,
    section_id: sectionId,
    title,
    summary,
    description,
    price_from: price,
    currency,
    duration_days: duration,
    duration_nights: duration === null ? null : Math.max(0, duration - 1),
    included_items: listFromTextarea(value(formData, "included_items", 5000)),
    excluded_items: listFromTextarea(value(formData, "excluded_items", 5000)),
    makkah_hotel_name: value(formData, "makkah_hotel_name", 180),
    madinah_hotel_name: value(formData, "madinah_hotel_name", 180),
    visa_country: value(formData, "visa_country", 120),
    visa_type: value(formData, "visa_type", 120),
    visa_processing_days: visaProcessingDays,
    visa_requirements: listFromTextarea(value(formData, "visa_requirements", 5000)),
  }).eq("tenant_id", tenantId).eq("id", programId);
  if (error) redirect("/admin/programs?error=save");
  const roomPriceError = await saveRoomPrices(supabase, tenantId, programId, currency, roomPrices);
  if (roomPriceError) redirect("/admin/programs?error=room-prices-save");
  revalidatePath("/admin/programs");
  updateTag(publicTenantContentTag(tenantId));
  revalidatePath("/");
  redirect("/admin/programs?updated=1");
}

export async function deleteProgram(formData: FormData) {
  const tenantId = value(formData, "tenant_id", 36);
  const programId = value(formData, "program_id", 36);
  const { supabase, membership } = await requireActiveMembership(tenantId, ["owner", "admin", "editor"]);
  if (!membership) redirect("/admin/programs?error=permission");

  const { count } = await supabase.from("inquiries").select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId).eq("package_id", programId);
  if (count) redirect("/admin/programs?error=linked");

  const { data: photos } = await supabase.from("package_images").select("image_url")
    .eq("tenant_id", tenantId).eq("package_id", programId);
  const { error } = await supabase.from("travel_packages").delete().eq("tenant_id", tenantId).eq("id", programId);
  if (error) redirect("/admin/programs?error=delete");

  const bucketMarker = "/storage/v1/object/public/tenant-media/";
  const paths = (photos ?? []).flatMap(({ image_url }) => {
    const markerIndex = image_url.indexOf(bucketMarker);
    return markerIndex < 0 ? [] : [decodeURIComponent(image_url.slice(markerIndex + bucketMarker.length))];
  });
  if (paths.length) await supabase.storage.from("tenant-media").remove(paths);
  revalidatePath("/admin/programs");
  updateTag(publicTenantContentTag(tenantId));
  revalidatePath("/");
  redirect("/admin/programs?deleted=1");
}

export async function deleteProgramPhoto(formData: FormData) {
  const tenantId = value(formData, "tenant_id", 36);
  const photoId = value(formData, "photo_id", 36);
  const { supabase, membership } = await requireActiveMembership(tenantId, ["owner", "admin", "editor"]);
  if (!membership) redirect("/admin/programs?error=permission");

  const { data: photo } = await supabase.from("package_images").select("image_url, package_id")
    .eq("tenant_id", tenantId).eq("id", photoId).maybeSingle();
  if (!photo) redirect("/admin/programs?error=photo-missing");
  const { error } = await supabase.from("package_images").delete().eq("tenant_id", tenantId).eq("id", photoId);
  if (error) redirect("/admin/programs?error=photo-delete");

  const marker = "/storage/v1/object/public/tenant-media/";
  const markerIndex = photo.image_url.indexOf(marker);
  if (markerIndex >= 0) {
    const path = decodeURIComponent(photo.image_url.slice(markerIndex + marker.length));
    await supabase.storage.from("tenant-media").remove([path]);
  }
  revalidatePath("/admin/programs");
  updateTag(publicTenantContentTag(tenantId));
  revalidatePath("/");
  redirect("/admin/programs?photoDeleted=1");
}
