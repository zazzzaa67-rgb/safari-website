"use client";

import { useActionState } from "react";
import { issueDomainChallenge, verifyDomain, type DomainFormState, type SimpleFormState } from "./actions";

const emptyDomainState: DomainFormState = {};
const emptySimpleState: SimpleFormState = {};

export function AddDomainForm({ tenants }: { tenants: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<DomainFormState, FormData>(issueDomainChallenge, emptyDomainState);
  return <div className="platform-card platform-form">
    <h2>إضافة دومين</h2><p>أدخل النطاق الذي اشتريته. سنعرض سجل TXT لإثبات ملكيته قبل ربطه بالشركة.</p>
    <form action={action}>
      <div className="platform-form-grid"><label>الشركة<select name="tenantId" required defaultValue=""><option value="" disabled>اختر الشركة</option>{tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}</select></label><label>الدومين<input name="domain" required dir="ltr" placeholder="www.example.com" /></label></div>
      <button className="platform-primary" type="submit" disabled={pending || tenants.length === 0}>{pending ? "جارٍ تجهيز سجل التحقق…" : "إضافة وتجهيز TXT"}</button>
    </form>
    {state.error && <p className="platform-message is-error" role="alert">{state.error}</p>}
    {state.challenge && <div className="platform-challenge"><strong>أضف سجل TXT في لوحة DNS</strong><dl><dt>الاسم / Host</dt><dd dir="ltr">{state.challenge.host}</dd><dt>القيمة / Value</dt><dd dir="ltr">{state.challenge.value}</dd></dl><p>احتفظ بالقيمة كما هي حتى يكتمل التحقق. تنتهي صلاحيتها بعد 24 ساعة.</p></div>}
  </div>;
}

export function VerifyDomainForm({ domainId }: { domainId: string }) {
  const [state, action, pending] = useActionState<SimpleFormState, FormData>(verifyDomain, emptySimpleState);
  return <div className="platform-verify"><form action={action}><input type="hidden" name="domainId" value={domainId} /><button className="platform-secondary" type="submit" disabled={pending}>{pending ? "جارٍ فحص DNS…" : "تحقق من TXT"}</button></form>{state.error && <p className="platform-message is-error" role="alert">{state.error}</p>}{state.success && <p className="platform-message is-success" role="status">{state.success}</p>}</div>;
}
