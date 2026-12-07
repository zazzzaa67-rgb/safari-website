"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function ProgramPhotoUpload({ tenantId, programId }: { tenantId: string; programId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/admin/programs/images", { method: "POST", body: new FormData(form) }).catch(() => null);
    const result = await response?.json().catch(() => null);
    setBusy(false);
    if (!response?.ok) {
      setMessage(result?.error ?? "تعذر رفع الصورة. حاول مرة أخرى.");
      return;
    }
    form.reset();
    setMessage("تم رفع الصورة وحفظها.");
    router.refresh();
  }

  return <form onSubmit={submit} className="program-upload-form">
    <input type="hidden" name="tenant_id" value={tenantId} />
    <input type="hidden" name="program_id" value={programId} />
    <label>أضف صورة<input type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/avif" required /></label>
    <label>وصف الصورة<input name="alt_text" maxLength={180} placeholder="مثال: المسجد الحرام" /></label>
    <button className="workspace-secondary-button" type="submit" disabled={busy}>{busy ? "جارٍ الرفع…" : "رفع الصورة"}</button>
    {message && <p className="upload-status" role="status">{message}</p>}
  </form>;
}
