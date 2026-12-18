"use client";

import { useId, useState, type FormEvent } from "react";
import type { Service } from "@/lib/types";

type InquiryFormProps = {
  service: Pick<Service, "slug" | "title">;
  packageId?: string;
  flightInquiry?: { details: string; destination: string; date: string };
};

export function InquiryForm({ service, packageId, flightInquiry }: InquiryFormProps) {
  const id = useId();
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setStatus("submitting");
    setErrorMessage("");
    const fields = new FormData(form);
    const response = await fetch("/api/inquiries", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: fields.get("name"),
        phone: fields.get("phone"),
        email: fields.get("email"),
        service_slug: service.slug,
        package_id: packageId ?? "",
        requested_destination: fields.get("destination"),
        travel_date: fields.get("date"),
        traveler_count: fields.get("travelers"),
        message: fields.get("message"),
        flight_details: flightInquiry?.details ?? "",
      }),
    }).catch(() => null);

    if (response?.ok) {
      setStatus("success");
      form.reset();
    } else {
      const body = await response?.json().catch(() => null);
      setErrorMessage(body?.error ?? "لم نتمكن من إرسال الاستفسار. حاول مرة أخرى.");
      setStatus("error");
    }
  }

  return (
    <form className="inquiry-form" onSubmit={handleSubmit}>
      <input type="hidden" name="service" value={service.title} />

      <div className="inquiry-fields">
        <div className="field">
          <label htmlFor={`${id}-name`}>الاسم</label>
          <input id={`${id}-name`} name="name" autoComplete="name" required placeholder="اكتب اسمك" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-phone`}>رقم التواصل</label>
          <input id={`${id}-phone`} name="phone" type="tel" autoComplete="tel" required placeholder="رقم الهاتف" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-email`}>البريد الإلكتروني (اختياري)</label>
          <input id={`${id}-email`} name="email" type="email" autoComplete="email" placeholder="name@example.com" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-destination`}>الوجهة أو تفاصيل الخدمة</label>
          <input id={`${id}-destination`} name="destination" defaultValue={flightInquiry?.destination} placeholder="مثال: إسطنبول" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-date`}>موعد السفر المتوقع</label>
          <input id={`${id}-date`} name="date" type="date" defaultValue={flightInquiry?.date} />
        </div>
        <div className="field">
          <label htmlFor={`${id}-travelers`}>عدد المسافرين</label>
          <input id={`${id}-travelers`} name="travelers" type="number" min="1" max="50" defaultValue="1" />
        </div>
        <div className="field inquiry-message">
          <label htmlFor={`${id}-message`}>تفاصيل إضافية</label>
          <textarea id={`${id}-message`} name="message" rows={4} placeholder="اكتب أي تفاصيل تساعدنا على فهم طلبك" />
        </div>
      </div>

      <button className="btn btn-primary inquiry-submit" type="submit" disabled={status === "submitting"}>
        {status === "submitting" ? "جارٍ إرسال الاستفسار…" : "أرسل استفسارك"} <span aria-hidden="true">←</span>
      </button>
      {status === "success" && (
        <p className="inquiry-status" role="status">
          وصل استفسارك بنجاح. هنتواصل معاك على رقم الهاتف اللي سجلته لمراجعة التفاصيل والتوفر قبل تأكيد الحجز.
        </p>
      )}
      {status === "error" && <p className="inquiry-error" role="alert">{errorMessage}</p>}
      <p className="inquiry-note">
        هذا النموذج للاستفسار فقط. التوفر والأسعار النهائية تحتاج إلى تأكيد.
      </p>
    </form>
  );
}
