import "server-only";
import { formatPersonName } from "@/lib/br";
import { cache } from "react";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { phoneRequired } from "@/lib/br-fields";
import { db, schema } from "@/db";
import { ActionError } from "./auth";
import { audit } from "./audit";
import { appUrl, brandedEmail, sendEmail } from "./email";
import { parseVitrine, vitrineSchema } from "@/lib/vitrine-schema";

export const getVitrine = cache(async () => {
  if (!process.env.DATABASE_URL) return parseVitrine({});
  const [row] = await db.select().from(schema.platformSettings).where(eq(schema.platformSettings.id, 1));
  return parseVitrine(row?.data);
});

export async function saveVitrine(actor: { userId: string }, raw: unknown) {
  const data = vitrineSchema.parse(raw);
  await db
    .insert(schema.platformSettings)
    .values({ id: 1, data })
    .onConflictDoUpdate({ target: schema.platformSettings.id, set: { data, updatedAt: new Date() } });
  await audit({ userId: actor.userId }, "platform.vitrine.update");
}

/** Site de exemplo existe e está ativo? */
export async function demoAvailable(slug: string) {
  if (!slug || !process.env.DATABASE_URL) return false;
  const [c] = await db.select({ status: schema.companies.status, siteEnabled: schema.companies.siteEnabled }).from(schema.companies).where(eq(schema.companies.slug, slug));
  return c?.status === "ACTIVE" && c.siteEnabled;
}

export const leadSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome").max(100).transform(formatPersonName),
  company: z.string().trim().max(100).default(""),
  phone: phoneRequired,
  email: z.union([z.literal(""), z.string().trim().toLowerCase().email("E-mail inválido").max(120)]).default(""),
  city: z.string().trim().max(80).default(""),
  teamSize: z.string().trim().max(20).default(""),
  message: z.string().trim().max(1000).default(""),
});

/** Empresa cliente que indicou (link /?indicacao=<slug>), se existir e estiver ativa. */
export async function referrerBySlug(slug: string | undefined | null) {
  if (!slug || !/^[a-z0-9-]{2,60}$/.test(slug) || !process.env.DATABASE_URL) return null;
  const [c] = await db.select({ id: schema.companies.id, name: schema.companies.name, status: schema.companies.status }).from(schema.companies).where(eq(schema.companies.slug, slug));
  return c && c.status === "ACTIVE" ? { id: c.id, name: c.name } : null;
}

export async function createLead(raw: unknown, ip: string, refSlug?: string | null) {
  const input = leadSchema.parse(raw);
  const ref = await referrerBySlug(refSlug);
  const [lead] = await db.insert(schema.platformLeads).values({ ...input, ip, referredByCompanyId: ref?.id ?? null }).returning({ id: schema.platformLeads.id });
  return { id: lead.id, input };
}

/** Avisa os donos da plataforma por e-mail. */
export async function notifyLead(input: z.infer<typeof leadSchema>, referrer?: string | null) {
  try {
    const admins = await db.select({ email: schema.users.email }).from(schema.users).where(eq(schema.users.isPlatformAdmin, true));
    const v = await getVitrine();
    const rows: [string, string][] = [
      ["Nome", input.name],
      ["Empresa", input.company || "—"],
      ["WhatsApp", input.phone],
    ];
    if (input.email) rows.push(["E-mail", input.email]);
    if (input.city) rows.push(["Cidade", input.city]);
    if (input.teamSize) rows.push(["Tamanho da equipe", input.teamSize]);
    if (referrer) rows.push(["Indicado por", referrer]);
    const { html, text } = brandedEmail({
      brand: { companyName: v.brand.name },
      title: "Novo interessado no site",
      intro: input.message ? `Mensagem:\n“${input.message}”` : "Alguém pediu para conhecer o sistema.",
      rows,
      button: { label: "Ver interessados", url: `${await appUrl()}/plataforma/interessados` },
      note: "Dica: responda no WhatsApp ainda hoje.",
    });
    for (const a of admins) await sendEmail({ to: a.email, subject: `Novo interessado: ${input.name}${input.company ? ` (${input.company})` : ""}`, html, text, fromName: v.brand.name, replyTo: input.email || undefined });
  } catch (e) {
    console.error("[vitrine] aviso de interessado", e);
  }
}

export async function listLeads() {
  const rows = await db
    .select({ lead: schema.platformLeads, referrerName: schema.companies.name, referrerPaidUntil: schema.companies.paidUntil })
    .from(schema.platformLeads)
    .leftJoin(schema.companies, eq(schema.companies.id, schema.platformLeads.referredByCompanyId))
    .orderBy(desc(schema.platformLeads.createdAt))
    .limit(500);
  return rows.map((r) => ({ ...r.lead, referrerName: r.referrerName, referrerPaidUntil: r.referrerPaidUntil }));
}

/** Indicação que virou cliente: soma 30 dias ao "pago até" da empresa que indicou (uma vez por indicado). */
export async function rewardReferral(actor: { userId: string }, leadId: string) {
  return db.transaction(async (tx) => {
    const [l] = await tx.select().from(schema.platformLeads).where(eq(schema.platformLeads.id, leadId)).for("update");
    if (!l?.referredByCompanyId) throw new ActionError("Este interessado não veio por indicação.");
    if (l.referralRewardedAt) throw new ActionError("O mês grátis desta indicação já foi dado.");
    const [c] = await tx.select({ paidUntil: schema.companies.paidUntil, name: schema.companies.name }).from(schema.companies).where(eq(schema.companies.id, l.referredByCompanyId));
    const today = new Date().toISOString().slice(0, 10);
    const base = c?.paidUntil && c.paidUntil > today ? c.paidUntil : today;
    const d = new Date(base + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + 30);
    const paidUntil = d.toISOString().slice(0, 10);
    await tx.update(schema.companies).set({ paidUntil }).where(eq(schema.companies.id, l.referredByCompanyId));
    await tx.update(schema.platformLeads).set({ referralRewardedAt: new Date() }).where(eq(schema.platformLeads.id, leadId));
    await audit({ userId: actor.userId }, "platform.referral.reward", "company", l.referredByCompanyId, { leadId, paidUntil });
    return { company: c?.name ?? "", paidUntil };
  });
}

/** Indicações feitas por uma empresa (para a tela "Indique e ganhe"). */
export async function listReferrals(companyId: string) {
  return db
    .select({ name: schema.platformLeads.name, company: schema.platformLeads.company, status: schema.platformLeads.status, rewardedAt: schema.platformLeads.referralRewardedAt, createdAt: schema.platformLeads.createdAt })
    .from(schema.platformLeads)
    .where(eq(schema.platformLeads.referredByCompanyId, companyId))
    .orderBy(desc(schema.platformLeads.createdAt))
    .limit(100);
}

const leadUpdate = z.object({ status: z.enum(["NEW", "CONTACTED", "CLIENT", "LOST"]), notes: z.string().trim().max(2000).default("") });

export async function updateLead(actor: { userId: string }, id: string, raw: unknown) {
  const input = leadUpdate.parse(raw);
  const r = await db.update(schema.platformLeads).set(input).where(eq(schema.platformLeads.id, id)).returning({ id: schema.platformLeads.id });
  if (!r.length) throw new ActionError("Interessado não encontrado.");
  await audit({ userId: actor.userId }, "platform.lead.update", "lead", id, { status: input.status });
}
