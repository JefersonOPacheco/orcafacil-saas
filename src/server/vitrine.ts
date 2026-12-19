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

export async function createLead(raw: unknown, ip: string) {
  const input = leadSchema.parse(raw);
  const [lead] = await db.insert(schema.platformLeads).values({ ...input, ip }).returning({ id: schema.platformLeads.id });
  return { id: lead.id, input };
}

/** Avisa os donos da plataforma por e-mail. */
export async function notifyLead(input: z.infer<typeof leadSchema>) {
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
  return db.select().from(schema.platformLeads).orderBy(desc(schema.platformLeads.createdAt)).limit(500);
}

const leadUpdate = z.object({ status: z.enum(["NEW", "CONTACTED", "CLIENT", "LOST"]), notes: z.string().trim().max(2000).default("") });

export async function updateLead(actor: { userId: string }, id: string, raw: unknown) {
  const input = leadUpdate.parse(raw);
  const r = await db.update(schema.platformLeads).set(input).where(eq(schema.platformLeads.id, id)).returning({ id: schema.platformLeads.id });
  if (!r.length) throw new ActionError("Interessado não encontrado.");
  await audit({ userId: actor.userId }, "platform.lead.update", "lead", id, { status: input.status });
}
