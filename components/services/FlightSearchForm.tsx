"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Service } from "@/lib/types";
import { popularAirports } from "@/lib/data/airports";
import type { FlightOption, FlightTripType } from "@/lib/types/travel-search";
import { InquiryForm } from "@/components/ui/InquiryForm";
import styles from "./flight-search-form.module.css";

type SearchResponse = {
  results?: FlightOption[];
  observedAt?: string | null;
  error?: string;
};

type NearbyFare = {
  origin: string;
  destination: string;
  departureDate: string;
  amount: number;
  currency: string;
  priceStatus: "verified" | "unverified";
};

type NearbyResponse = { fares?: NearbyFare[]; error?: string };

type InquirySelection = {
  id: string;
  destination: string;
  date: string;
  summary: string;
  details: string;
};

function todayInEgypt(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function formatCurrency(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("ar-EG", { style: "currency", currency }).format(amount);
  } catch {
    return `${amount.toLocaleString("ar-EG")} ${currency}`;
  }
}

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (!hours) return `${remainingMinutes} دقيقة`;
  return remainingMinutes ? `${hours} س ${remainingMinutes} د` : `${hours} ساعة`;
}

function splitDateTime(value: string): { time: string; date: string } {
  if (!value) return { time: "—", date: "" };
  const [date = "", time = ""] = value.split("T");
  return {
    time: time.slice(0, 5) || "—",
    date: date.split("-").reverse().join("/"),
  };
}

function airportName(code: string): string {
  return popularAirports.find((airport) => airport.code === code)?.city ?? code;
}

function dateOnly(value: string | undefined): string {
  return value?.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? "";
}

function formatInquiryLeg(label: string, leg: FlightOption["outbound"]): string {
  const first = leg.segments[0];
  const last = leg.segments.at(-1);
  if (!first || !last) return `${label}: ${leg.carrier}`;
  const flightNumbers = leg.segments.map((segment) => segment.flightNumber).filter(Boolean).join("، ");
  const departure = splitDateTime(first.departureTime);
  const arrival = splitDateTime(last.arrivalTime);
  return `${label}: ${leg.carrier}${flightNumbers ? ` (${flightNumbers})` : ""}؛ ${first.departureAirport} ${departure.date} ${departure.time} ← ${last.arrivalAirport} ${arrival.date} ${arrival.time}`;
}

function createFlightSelection(flight: FlightOption, index: number): InquirySelection {
  const first = flight.outbound.segments[0];
  const last = flight.outbound.segments.at(-1);
  const origin = first?.departureAirport ?? "—";
  const destination = last?.arrivalAirport ?? "—";
  const details = [
    `شركة الطيران: ${flight.outbound.carrier}`,
    `رقم العرض: ${flight.id || index + 1}`,
    formatInquiryLeg("الذهاب", flight.outbound),
    ...(flight.inbound ? [formatInquiryLeg("العودة", flight.inbound)] : []),
    `السعر الظاهر للمسافر: ${formatCurrency(flight.amount, flight.currency)}`,
    `حالة السعر: ${flight.priceStatus === "verified" ? "موثق وقت البحث" : "استرشادي"}`,
    `درجة السفر: ${flight.cabinClass === "economy" ? "اقتصادية" : flight.cabinClass}`,
  ].join("\n");
  return {
    id: `flight-${flight.id || index}`,
    destination: `${origin} → ${destination}`,
    date: dateOnly(first?.departureTime),
    summary: `${flight.outbound.carrier} · ${origin} إلى ${destination} · ${formatCurrency(flight.amount, flight.currency)}`,
    details,
  };
}

function FlightLegSummary({ label, leg }: { label: string; leg: FlightOption["outbound"] }) {
  const first = leg.segments[0];
  const last = leg.segments.at(-1);
  const departure = splitDateTime(first?.departureTime ?? "");
  const arrival = splitDateTime(last?.arrivalTime ?? "");
  const stops = Math.max(leg.segments.length - 1, 0);

  return (
    <div className="flight-leg">
      <div className="flight-leg-heading">
        <strong className="flight-leg-label">{label}</strong>
        <span className="flight-leg-carrier">{leg.carrier}</span>
        <span className="flight-leg-duration">{formatDuration(leg.durationMinutes)}</span>
      </div>
      <div className="flight-route-line">
        <div className="flight-point flight-point-departure">
          <strong>{departure.time}</strong>
          <span>{airportName(first?.departureAirport ?? "")}</span>
          <small>{first?.departureAirport ?? "—"} · {departure.date}</small>
        </div>
        <div className="flight-route-connector" aria-label={`${stops} توقفات`}>
          <span>{formatDuration(leg.durationMinutes)}</span>
          <span className="flight-route-track" aria-hidden="true"><i /></span>
          <small>{stops === 0 ? "مباشرة" : `${stops} ${stops === 1 ? "توقف" : "توقفات"}`}</small>
        </div>
        <div className="flight-point flight-point-arrival">
          <strong>{arrival.time}</strong>
          <span>{airportName(last?.arrivalAirport ?? "")}</span>
          <small>{last?.arrivalAirport ?? "—"} · {arrival.date}</small>
        </div>
      </div>
    </div>
  );
}

export function FlightSearchForm({ service }: { service: Pick<Service, "slug" | "title"> }) {
  const [tripType, setTripType] = useState<FlightTripType>("round-trip");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<FlightOption[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [observedAt, setObservedAt] = useState<string | null>(null);
  const [nearbyFares, setNearbyFares] = useState<NearbyFare[]>([]);
  const [isLoadingNearby, setIsLoadingNearby] = useState(true);
  const [nearbyError, setNearbyError] = useState("");
  const [selectedInquiry, setSelectedInquiry] = useState<InquirySelection | null>(null);
  const [origin, setOrigin] = useState("CAI");
  const [destination, setDestination] = useState("JED");
  const [departureDate, setDepartureDate] = useState("");
  const searchFormRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/flights/nearby", { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json() as NearbyResponse;
        if (!response.ok) throw new Error(payload.error || "تعذر تحميل أقرب الأسعار.");
        setNearbyFares(payload.fares ?? []);
      })
      .catch((loadError: unknown) => {
        if (loadError instanceof Error && loadError.name !== "AbortError") {
          setNearbyError(loadError.message || "تعذر تحميل أقرب الأسعار.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingNearby(false);
      });

    return () => controller.abort();
  }, []);

  function chooseNearbyFare(fare: NearbyFare) {
    setOrigin(fare.origin);
    setDestination(fare.destination);
    setDepartureDate(fare.departureDate);
    setTripType("one-way");
    setSelectedInquiry({
      id: `nearby-${fare.origin}-${fare.destination}-${fare.departureDate}`,
      destination: `${airportName(fare.origin)} (${fare.origin}) → ${airportName(fare.destination)} (${fare.destination})`,
      date: fare.departureDate,
      summary: `${airportName(fare.origin)} إلى ${airportName(fare.destination)} · ${formatCurrency(fare.amount, fare.currency)} (سعر استرشادي)`,
      details: [
        "استفسار عن سعر رحلة قريبة (لا يمثل تذكرة أو رحلة مؤكدة)",
        `المسار: ${airportName(fare.origin)} (${fare.origin}) → ${airportName(fare.destination)} (${fare.destination})`,
        `تاريخ المغادرة: ${fare.departureDate}`,
        `السعر الظاهر للمسافر: ${formatCurrency(fare.amount, fare.currency)}`,
        `حالة السعر: ${fare.priceStatus === "verified" ? "موثق وقت البحث" : "استرشادي"}`,
      ].join("\n"),
    });
    document.getElementById("flight-inquiry-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function searchFlights(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError("");
    setResults([]);
    setHasSearched(false);
    setSelectedInquiry(null);

    const formData = new FormData(event.currentTarget);
    const search = {
      origin: formData.get("origin"),
      destination: formData.get("destination"),
      departureDate: formData.get("departureDate"),
      returnDate: formData.get("returnDate"),
      tripType,
      adults: Number(formData.get("adults")),
      cabinClass: formData.get("cabinClass"),
    };

    try {
      const response = await fetch("/api/flights/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(search),
      });
      const payload = await response.json() as SearchResponse;
      if (!response.ok) throw new Error(payload.error || "تعذر جلب الأسعار الآن.");
      setResults(payload.results ?? []);
      setObservedAt(payload.observedAt ?? null);
      setHasSearched(true);
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : "تعذر جلب الأسعار الآن.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className={`live-search ${styles.workspace}`}>
      <form ref={searchFormRef} className="live-search-form" onSubmit={searchFlights}>
        <div className="trip-type-control" role="group" aria-label="نوع الرحلة">
          <button type="button" aria-pressed={tripType === "round-trip"} onClick={() => setTripType("round-trip")}>ذهاب وعودة</button>
          <button type="button" aria-pressed={tripType === "one-way"} onClick={() => setTripType("one-way")}>ذهاب فقط</button>
        </div>

        <div className="live-search-fields">
          <div className="field">
            <label htmlFor="flight-origin">من</label>
            <select id="flight-origin" name="origin" value={origin} onChange={(event) => setOrigin(event.target.value)}>
              {popularAirports.map((airport) => <option key={airport.code} value={airport.code}>{airport.city} ({airport.code})</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="flight-destination">إلى</label>
            <select id="flight-destination" name="destination" value={destination} onChange={(event) => setDestination(event.target.value)}>
              {popularAirports.map((airport) => <option key={airport.code} value={airport.code}>{airport.city} ({airport.code})</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="flight-departure">تاريخ الذهاب</label>
            <input id="flight-departure" name="departureDate" type="date" min={todayInEgypt()} value={departureDate} onChange={(event) => setDepartureDate(event.target.value)} required />
          </div>
          {tripType === "round-trip" && (
            <div className="field">
              <label htmlFor="flight-return">تاريخ العودة</label>
              <input id="flight-return" name="returnDate" type="date" min={todayInEgypt()} required />
            </div>
          )}
          <div className="field">
            <label htmlFor="flight-adults">المسافرون</label>
            <select id="flight-adults" name="adults" defaultValue="1">
              {Array.from({ length: 9 }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count} {count === 1 ? "مسافر" : "مسافرين"}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="flight-cabin">درجة السفر</label>
            <select id="flight-cabin" name="cabinClass" defaultValue="economy">
              <option value="economy">اقتصادية</option>
              <option value="premium_economy">اقتصادية مميزة</option>
              <option value="business">رجال الأعمال</option>
              <option value="first">الأولى</option>
            </select>
          </div>
        </div>

        <button className="btn btn-primary live-search-submit" type="submit" disabled={isLoading}>
          {isLoading ? "جاري البحث…" : "ابحث عن الرحلات والأسعار"}
          {!isLoading && <span aria-hidden="true">←</span>}
        </button>
        <p className="live-search-note">الأسعار استرشادية وقت البحث وقد تتغير قبل إتمام الحجز.</p>
      </form>

      <div className={styles.columns}>
      <aside className={styles.inquiryColumn} id="flight-inquiry-form" aria-labelledby="flight-inquiry-title">
        <span className="hotel-search-eyebrow">استفسار الطيران</span>
        <h3 id="flight-inquiry-title">تابع الرحلة مع فريق سفاري</h3>
        <p>اختار رحلة من النتائج ليرتبط استفسارك بتفاصيلها، أو أرسل استفسارًا عامًا عن مسارك.</p>
        {selectedInquiry && <div className={styles.selectedFlight}>
          <strong>الرحلة المختارة</strong>
          <span>{selectedInquiry.summary}</span>
          <button type="button" onClick={() => setSelectedInquiry(null)}>إلغاء الاختيار</button>
        </div>}
        <InquiryForm
          key={selectedInquiry?.id ?? "general-flight-inquiry"}
          service={service}
          flightInquiry={selectedInquiry ? {
            details: selectedInquiry.details,
            destination: selectedInquiry.destination,
            date: selectedInquiry.date,
          } : undefined}
        />
      </aside>

      <section className={styles.resultsColumn} aria-label="الرحلات المتاحة">
      <section className="nearby-flight-section" aria-label="أقرب أسعار الرحلات إلى السعودية">
        <div className="nearby-flight-heading">
          <span className="hotel-search-eyebrow">رحلات قريبة من موعدك</span>
          <h3>من القاهرة وبرج العرب إلى السعودية</h3>
          <p>أقرب مواعيد السفر وأسعارها التقريبية خلال الأسبوعين القادمين.</p>
        </div>
        {isLoadingNearby && <p className="search-feedback" role="status">جاري تحميل أقرب الرحلات المتاحة…</p>}
        {nearbyError && <p className="search-error" role="alert">{nearbyError}</p>}
        {!isLoadingNearby && !nearbyError && !nearbyFares.length && <p className="search-feedback">لا توجد أسعار قريبة متاحة حاليًا. جرّب البحث بتاريخ ووجهة محددين.</p>}
        {nearbyFares.length > 0 && (
          <div className="nearby-flight-grid">
            {nearbyFares.map((fare) => (
              <article className="nearby-flight-card" key={`${fare.origin}-${fare.destination}-${fare.departureDate}`}>
                <div className="nearby-route"><span>{airportName(fare.origin)}</span><span aria-hidden="true">←</span><span>{airportName(fare.destination)}</span></div>
                <time dateTime={fare.departureDate}>{new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${fare.departureDate}T12:00:00Z`))}</time>
                <strong>{formatCurrency(fare.amount, fare.currency)}</strong>
                <small>للمسافر · اتجاه واحد · {fare.priceStatus === "verified" ? "سعر موثق وقت البحث" : "سعر استرشادي"}</small>
                <button className="nearby-flight-select" type="button" onClick={() => chooseNearbyFare(fare)}>استفسر عن هذا السعر <span aria-hidden="true">←</span></button>
              </article>
            ))}
          </div>
        )}
        <p className="nearby-flight-note">الأسعار استرشادية وقد تتغير عند فتح تفاصيل الرحلة. يتم جلب أحدث نتائج متاحة من مزود الأسعار عند فتح الصفحة.</p>
      </section>

      {isLoading && <p className="search-feedback" role="status">جاري البحث عن الرحلات المتاحة…</p>}
      {error && <p className="search-error" role="alert">{error}</p>}
      {hasSearched && !results.length && <p className="search-feedback">لم نجد رحلات مطابقة للتفاصيل دي. جرّب تواريخ أو وجهة مختلفة.</p>}
      {results.length > 0 && (
        <section className="search-results" aria-label="نتائج الرحلات">
          <div className="results-heading">
            <div><h3>الرحلات المتاحة</h3><p>الأسعار حسب نتيجة البحث، والتأكيد النهائي عند المتابعة.</p></div>
            {observedAt && <time dateTime={observedAt}>وقت البحث: {new Date(observedAt).toLocaleString("ar-EG")}</time>}
          </div>
          {results.map((flight, index) => (
            <article className="flight-result-card reveal-on-scroll" key={flight.id || `${flight.outbound.carrier}-${index}`}>
              <div className="flight-result-details">
                <FlightLegSummary label="الذهاب" leg={flight.outbound} />
                {flight.inbound && <FlightLegSummary label="العودة" leg={flight.inbound} />}
              </div>
              <div className="flight-result-price">
                <span className="flight-result-price-label">السعر للمسافر</span>
                <strong>{formatCurrency(flight.amount, flight.currency)}</strong>
                <span className={flight.priceStatus === "verified" ? "price-status verified" : "price-status"}>
                  {flight.priceStatus === "verified" ? "سعر موثق وقت البحث" : "سعر استرشادي"}
                </span>
                <small className="flight-cabin-class">{flight.cabinClass === "economy" ? "الدرجة الاقتصادية" : flight.cabinClass}</small>
                <button className="flight-inquiry-button" type="button" onClick={() => {
                  setSelectedInquiry(createFlightSelection(flight, index));
                  document.getElementById("flight-inquiry-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
                }}>استفسر عن الرحلة</button>
              </div>
            </article>
          ))}
        </section>
      )}
      {!isLoading && !error && !hasSearched && results.length === 0 && <p className="search-feedback">اختر مواعيدك وابحث، أو استفسر عن أحد الأسعار القريبة الظاهرة هنا.</p>}
      </section>
      </div>
    </div>
  );
}
