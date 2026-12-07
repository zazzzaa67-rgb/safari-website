"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function PortfolioItemUpload({ tenantId }: { tenantId: string }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); const form = event.currentTarget;
    const response = await fetch("/api/admin/programs/images", { method: "POST", body: new FormData(form) }).catch(() => null);
    const result = await response?.json().catch(() => null); setBusy(false);
    if (!response?.ok) { setMessage(result?.error ?? "تعذر رفع الصورة."); return; }
    form.reset(); setMessage("تم رفع الصورة وحفظها."); router.refresh();
  }
  return <form onSubmit={submit} className="workspace-data-form portfolio-upload-form">
    <input type="hidden" name="mode" value="portfolio" /><input type="hidden" name="tenant_id" value={tenantId} />
    <div className="workspace-form-grid">
      <label>عنوان الصورة<input name="title" maxLength={180} placeholder="مثال: رحلة عمرة رمضان" /></label>
      <label>وصف بديل للصورة<input name="alt_text" maxLength={180} placeholder="وصف قصير للصورة" /></label>
      <label className="workspace-form-wide">وصف الرحلة<textarea name="description" rows={2} maxLength={1500} /></label>
      <label className="workspace-form-wide">الصورة<input name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/avif" required /></label>
    </div>
    <label className="portfolio-publish-check"><input type="checkbox" name="is_published" /> اعرضها في الموقع ومعرض الرحلات</label>
    <button className="workspace-primary-link" type="submit" disabled={busy}>{busy ? "جارٍ الرفع…" : "رفع الصورة"}</button>
    {message && <p className="upload-status" role="status">{message}</p>}
  </form>;
}
