"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { HotelOption } from "@/lib/types/travel-search";

type HotelSearchResponse = {
  status?: "processing" | "completed" | "failed";
  jobId?: string;
  retryAfter?: number;
  hotels?: HotelOption[];
  partial?: boolean;
  error?: string;
};

function todayInEgypt(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function nightsBetween(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 0;
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  return Number.isFinite(start) && end > start ? Math.round((end - start) / 86_400_000) : 0;
}

function formatCurrency(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("ar-EG", { style: "currency", currency }).format(amount);
  } catch {
    return `${amount.toLocaleString("ar-EG")} ${currency}`;
  }
}

function platformName(platform: string): string {
  const names: Record<string, string> = {
    booking: "Booking.com",
    google: "Google Hotels",
    airbnb: "Airbnb",
    vrbo: "Vrbo",
  };
  return names[platform] ?? platform;
}

function wait(milliseconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("تم إلغاء البحث", "AbortError"));
      return;
    }

    const finish = () => {
      signal.removeEventListener("abort", cancel);
      resolve();
    };
    const cancel = () => {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      reject(new DOMException("تم إلغاء البحث", "AbortError"));
    };
    const timer = window.setTimeout(finish, milliseconds);
    signal.addEventListener("abort", cancel, { once: true });
  });
}

export function HotelSearchForm() {
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState("");
  const [hotels, setHotels] = useState<HotelOption[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [isPartial, setIsPartial] = useState(false);
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const requestController = useRef<AbortController | null>(null);
  const stayNights = nightsBetween(checkIn, checkOut);

  useEffect(() => () => requestController.current?.abort(), []);

  async function readResponse(response: Response): Promise<HotelSearchResponse> {
    const payload = await response.json() as HotelSearchResponse;
    if (!response.ok) throw new Error(payload.error || "تعذر جلب أسعار الفنادق.");
    if (payload.status === "failed") throw new Error(payload.error || "تعذر إكمال البحث.");
    return payload;
  }

  async function searchHotels(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    requestController.current?.abort();
    const controller = new AbortController();
    requestController.current = controller;
    setIsLoading(true);
    setIsProcessing(false);
    setError("");
    setHotels([]);
    setHasSearched(false);

    const formData = new FormData(event.currentTarget);
    const search = {
      location: formData.get("location"),
      checkIn: formData.get("checkIn"),
      checkOut: formData.get("checkOut"),
      adults: Number(formData.get("adults")),
      rooms: Number(formData.get("rooms")),
      currency: "EGP",
    };

    try {
      let response = await fetch("/api/hotels/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(search),
        signal: controller.signal,
      });
      let payload = await readResponse(response);
      const deadline = Date.now() + 5 * 60 * 1000;

      while (payload.status === "processing" && payload.jobId) {
        if (Date.now() >= deadline) {
          throw new Error("البحث ما زال قيد التنفيذ. جرّب البحث مرة أخرى بعد قليل.");
        }
        setIsProcessing(true);
        await wait(Math.max(1000, (payload.retryAfter ?? 3) * 1000), controller.signal);
        response = await fetch(`/api/hotels/search?jobId=${encodeURIComponent(payload.jobId)}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        payload = await readResponse(response);
      }

      setHotels(payload.hotels ?? []);
      setIsPartial(payload.partial === true);
      setHasSearched(true);
    } catch (searchError) {
      if (searchError instanceof Error && searchError.name !== "AbortError") {
        setError(searchError.message || "تعذر جلب الأسعار الآن.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
        setIsProcessing(false);
      }
    }
  }

  return (
    <div className="live-search">
      <form className="live-search-form hotel-search-form" onSubmit={searchHotels}>
        <div className="hotel-search-intro">
          <span className="hotel-search-eyebrow">إقامة تناسب رحلتك</span>
          <h3>اختار وجهتك ومواعيد إقامتك</h3>
          <p>قارن أماكن الإقامة والأسعار المتاحة حسب المدينة والتواريخ.</p>
        </div>
        <div className="live-search-fields hotel-search-fields">
          <div className="field hotel-location-field">
            <label htmlFor="hotel-location">هتسافر فين؟</label>
            <input id="hotel-location" name="location" list="hotel-destinations" required minLength={2} maxLength={100} placeholder="اكتب مدينة أو وجهة سياحية" />
            <datalist id="hotel-destinations">
              {["القاهرة", "الإسكندرية", "الجيزة", "شرم الشيخ", "الغردقة", "الأقصر", "أسوان", "مكة المكرمة", "المدينة المنورة", "جدة", "الرياض", "دبي", "إسطنبول"].map((city) => <option key={city} value={city} />)}
            </datalist>
          </div>
          <div className="field">
            <label htmlFor="hotel-check-in">تاريخ الوصول</label>
            <input id="hotel-check-in" name="checkIn" type="date" min={todayInEgypt()} value={checkIn} onChange={(event) => {
              const nextCheckIn = event.target.value;
              setCheckIn(nextCheckIn);
              if (checkOut && checkOut <= nextCheckIn) setCheckOut("");
            }} required />
          </div>
          <div className="field">
            <label htmlFor="hotel-check-out">تاريخ المغادرة</label>
            <input id="hotel-check-out" name="checkOut" type="date" min={checkIn || todayInEgypt()} value={checkOut} onChange={(event) => setCheckOut(event.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="hotel-adults">النزلاء</label>
            <select id="hotel-adults" name="adults" defaultValue="2">
              {Array.from({ length: 8 }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count} {count === 1 ? "نزيل" : "نزلاء"}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="hotel-rooms">الغرف</label>
            <select id="hotel-rooms" name="rooms" defaultValue="1">
              {Array.from({ length: 5 }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count} {count === 1 ? "غرفة" : "غرف"}</option>)}
            </select>
          </div>
        </div>

        <div className="hotel-search-summary" aria-live="polite">
          <span className="hotel-summary-icon" aria-hidden="true">⌖</span>
          <span>{stayNights ? <><strong>{stayNights} {stayNights === 1 ? "ليلة" : "ليالي"}</strong> مدة الإقامة</> : "حدد تاريخ الوصول والمغادرة لحساب مدة الإقامة"}</span>
          <span className="hotel-currency-badge">الأسعار المطلوبة · جنيه مصري EGP</span>
        </div>

        <button className="btn btn-primary live-search-submit" type="submit" disabled={isLoading}>
          {isLoading ? "جاري البحث…" : "ابحث عن الفنادق والأسعار"}
          {!isLoading && <span aria-hidden="true">←</span>}
        </button>
        <p className="live-search-note">الأسعار والتوفر حسب بيانات منصات الحجز وقت البحث. لو رجعت المنصة بعملة أخرى هنوضحها كما هي، لأن البحث لا يضمن تحويل سعر الصرف.</p>
      </form>

      {isLoading && (
        <p className="search-feedback" role="status">
          {isProcessing ? "بنراجع الأسعار من منصات الحجز، وقد يستغرق البحث بعض الوقت…" : "جاري البحث عن الفنادق…"}
        </p>
      )}
      {error && <p className="search-error" role="alert">{error}</p>}
      {hasSearched && !hotels.length && <p className="search-feedback">لم نجد فنادق مطابقة للتواريخ والوجهة دي.</p>}
      {isPartial && <p className="search-feedback">بعض منصات الحجز لم تُرجع نتائج؛ الأسعار المعروضة من المنصات المتاحة فقط.</p>}
      {hotels.length > 0 && (
        <section className="search-results" aria-label="نتائج الفنادق">
          <div className="results-heading">
            <div><h3>أماكن الإقامة المتاحة</h3><p>الأسعار حسب التواريخ المختارة، والتأكيد النهائي من منصة الحجز.</p></div>
          </div>
          <div className="hotel-results-grid">
            {hotels.map((hotel) => (
              <article className="hotel-result-card reveal-on-scroll" key={hotel.id}>
                <div className="hotel-result-heading">
                  <div>
                    <span className="hotel-platform">متاح عبر {platformName(hotel.platform)}</span>
                    <h4>{hotel.name}</h4>
                    <p>{[hotel.city, hotel.country].filter(Boolean).join("، ") || hotel.propertyType || "فندق"}</p>
                  </div>
                  {hotel.guestRating !== undefined && (
                    <span className="hotel-rating">{hotel.guestRating}<small> / {hotel.ratingScale ?? 10}</small></span>
                  )}
                </div>
                <div className="hotel-price">
                  {hotel.totalPrice !== undefined && hotel.currency ? (
                    <>
                      <strong>{formatCurrency(hotel.totalPrice, hotel.currency)}</strong>
                      <span>إجمالي الإقامة · {hotel.nights || stayNights || "—"} {hotel.nights === 1 || (!hotel.nights && stayNights === 1) ? "ليلة" : "ليالي"}</span>
                      {hotel.nightlyPrice !== undefined && <small>{formatCurrency(hotel.nightlyPrice, hotel.currency)} · سعر الليلة</small>}
                      {hotel.currency !== "EGP" && <small className="hotel-currency-notice">السعر ظاهر بعملة المنصة؛ التحويل للجنيه غير متاح حالياً.</small>}
                    </>
                  ) : (
                    <span>السعر غير متاح لهذه الإقامة حالياً</span>
                  )}
                </div>
                {hotel.url && <a className="hotel-result-link" href={hotel.url} target="_blank" rel="noopener noreferrer">راجع التفاصيل في {platformName(hotel.platform)} <span aria-hidden="true">↗</span></a>}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

