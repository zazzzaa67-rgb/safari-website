import { AddDomainForm, VerifyDomainForm } from "./domain-forms";
import { deleteDomain } from "./actions";
import { requirePlatformAdmin } from "@/lib/server/platform-admin";

export default async function DomainsPage() {
  const { admin } = await requirePlatformAdmin();
  const [{ data: tenants, error: tenantsError }, { data: domains, error: domainsError }] = await Promise.all([
    admin.from("tenants").select("id,name").eq("is_active", true).order("name"),
    admin.from("tenant_domains").select("id,tenant_id,domain,verification_status,verified_at,created_at,tenants(name),platform_domain_challenges(expires_at)").order("created_at", { ascending: false }),
  ]);
  if (tenantsError || domainsError) throw new Error("تعذر تحميل الدومينات أو الشركات.");
  return <section className="platform-content">
    <div className="platform-heading"><div><span className="platform-eyebrow">النطاقات المخصصة</span><h1>الدومينات</h1><p>تحقق من ملكية النطاق عبر DNS ثم أكمل توجيه الاستضافة من مزود الدومين.</p></div></div>
    <AddDomainForm tenants={tenants ?? []} />
    <div className="platform-domain-list">{(domains ?? []).length === 0 ? <div className="platform-empty">لم تتم إضافة دومينات بعد.</div> : domains?.map((domain) => {
      const tenant = Array.isArray(domain.tenants) ? domain.tenants[0] : domain.tenants;
      const challenge = Array.isArray(domain.platform_domain_challenges) ? domain.platform_domain_challenges[0] : domain.platform_domain_challenges;
      return <article className="platform-card platform-domain" key={domain.id}>
        <div className="platform-tenant-title"><div><h2 dir="ltr">{domain.domain}</h2><span>{tenant?.name ?? "شركة غير معروفة"}</span></div><span className={`platform-status ${domain.verification_status === "verified" ? "is-active" : "is-pending"}`}>{domain.verification_status === "verified" ? "موثق" : domain.verification_status === "rejected" ? "مرفوض" : "بانتظار التحقق"}</span></div>
        {domain.verification_status === "verified" ? <p>تم التوثيق: {new Date(domain.verified_at).toLocaleDateString("ar-EG")}</p> : <><p>{challenge ? `سجل التحقق صالح حتى ${new Date(challenge.expires_at).toLocaleString("ar-EG")}` : "لا يوجد سجل تحقق صالح حالياً."}</p><VerifyDomainForm domainId={domain.id} /></>}
        <form action={deleteDomain} className="platform-delete-form"><input type="hidden" name="domainId" value={domain.id} /><button className="platform-danger" type="submit">حذف الدومين</button></form>
      </article>;
    })}</div>
  </section>;
}
