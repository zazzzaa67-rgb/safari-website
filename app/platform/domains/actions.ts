"use server";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { domainToASCII } from "node:url";
import { isIP } from "node:net";
import { resolveTxt } from "node:dns/promises";
import { revalidatePath, updateTag } from "next/cache";
import { requirePlatformAdmin } from "@/lib/server/platform-admin";
import { tenantHostResolutionTag } from "@/lib/server/cache-tags";

export type DomainFormState = { error?: string; challenge?: { domain: string; host: string; value: string } };
export type SimpleFormState = { error?: string; success?: string };

function normalizeDomain(input: string) {
  const ascii = domainToASCII(input.trim().replace(/\.$/, "").toLowerCase());
  if (!ascii || ascii.length > 253 || isIP(ascii) || !/^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(ascii)) return null;
  return ascii;
}

export async function issueDomainChallenge(_previous: DomainFormState, formData: FormData): Promise<DomainFormState> {
  const { admin, userId } = await requirePlatformAdmin();
  const tenantId = String(formData.get("tenantId") ?? "");
  const domain = normalizeDomain(String(formData.get("domain") ?? ""));
  if (!/^[0-9a-f-]{36}$/i.test(tenantId) || !domain) return { error: "اكتب دوميناً صحيحاً بدون https:// أو مسار." };
  const token = randomBytes(32).toString("hex");
  const hash = createHash("sha256").update(token).digest("hex");
  const { data: domainId, error } = await admin.rpc("platform_issue_domain_challenge", { p_tenant_id: tenantId, p_domain: domain, p_token_hash: hash });
  if (error) return { error: error.message.includes("duplicate") ? "هذا الدومين مسجل بالفعل." : `تعذر إضافة الدومين: ${error.message}` };
  await admin.from("platform_audit_events").insert({ actor_user_id: userId, action: "domain.challenge_issued", tenant_id: tenantId, details: { domain, domain_id: domainId } });
  revalidatePath("/platform/domains");
  return { challenge: { domain, host: `_safari-verify.${domain}`, value: token } };
}

export async function verifyDomain(_previous: SimpleFormState, formData: FormData): Promise<SimpleFormState> {
  const { admin, userId } = await requirePlatformAdmin();
  const domainId = String(formData.get("domainId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(domainId)) return { error: "معرّف الدومين غير صالح." };
  const { data: challenge, error: challengeError } = await admin.from("platform_domain_challenges").select("token_hash,expires_at").eq("domain_id", domainId).maybeSingle();
  if (challengeError || !challenge) return { error: "أنشئ سجل التحقق أولاً ثم أعد المحاولة." };
  if (new Date(challenge.expires_at).getTime() <= Date.now()) return { error: "انتهت صلاحية سجل التحقق. أنشئ رمزاً جديداً." };
  const { data: domainRow, error: domainError } = await admin.from("tenant_domains").select("domain,tenant_id,verification_status").eq("id", domainId).maybeSingle();
  if (domainError || !domainRow || domainRow.verification_status !== "pending") return { error: "الدومين غير موجود أو تم توثيقه بالفعل." };
  let records: string[][];
  try { records = await resolveTxt(`_safari-verify.${domainRow.domain}`); }
  catch { return { error: "لم نعثر على سجل TXT بعد. راجع إعداد DNS وانتظر انتشار التغيير." }; }
  const expected = Buffer.from(challenge.token_hash, "hex");
  const verified = records.some((parts) => {
    const candidate = createHash("sha256").update(parts.join("")).digest();
    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
  });
  if (!verified) return { error: "سجل TXT موجود أو لم ينتشر بعد، لكن قيمته لا تطابق رمز التحقق." };
  const { error } = await admin.rpc("platform_mark_domain_verified", { p_domain_id: domainId, p_verified_token_hash: challenge.token_hash });
  if (error) return { error: `تعذر تثبيت التوثيق: ${error.message}` };
  await admin.from("platform_audit_events").insert({ actor_user_id: userId, action: "domain.verified", tenant_id: domainRow.tenant_id, details: { domain: domainRow.domain, domain_id: domainId } });
  updateTag(tenantHostResolutionTag);
  revalidatePath("/platform/domains");
  revalidatePath("/platform");
  return { success: `تم توثيق ${domainRow.domain}. وجّه سجلات DNS الخاصة بالاستضافة إلى مزود الاستضافة لإكمال الربط.` };
}

export async function deleteDomain(formData: FormData) {
  const { admin, userId } = await requirePlatformAdmin();
  const domainId = String(formData.get("domainId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(domainId)) throw new Error("معرّف الدومين غير صالح.");
  const { data: domainRow } = await admin.from("tenant_domains").select("domain,tenant_id").eq("id", domainId).maybeSingle();
  const { error } = await admin.rpc("platform_delete_domain", { p_domain_id: domainId });
  if (error) throw new Error(`تعذر حذف الدومين: ${error.message}`);
  if (domainRow) await admin.from("platform_audit_events").insert({ actor_user_id: userId, action: "domain.deleted", tenant_id: domainRow.tenant_id, details: { domain: domainRow.domain, domain_id: domainId } });
  updateTag(tenantHostResolutionTag);
  revalidatePath("/platform/domains");
  revalidatePath("/platform");
}
