import "server-only";
import { formatPersonName } from "@/lib/br";
import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { ActionError, destroyAllSessionsOf, hashPassword } from "./auth";
import { audit } from "./audit";
import { tempPassword } from "./crypto";
import { createDefaultDepartments, syncTemplate, templateByKey } from "./templates";

/** Endereços que não podem virar nome de empresa (colidem com páginas do sistema). */
export const RESERVED_SLUGS = new Set([
  "app", "api", "login", "esqueci-senha", "redefinir-senha", "logout", "sair", "entrar", "plataforma", "p", "proposta", "trocar-senha", "admin", "static",
  "_next", "favicon.ico", "robots.txt", "sitemap.xml", "assets", "public", "www", "suporte", "ajuda", "termos", "privacidade", "acompanhar", "instalar", "offline",
]);

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Use pelo menos 3 caracteres")
  .max(40)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use só letras minúsculas, números e hífen")
  .refine((s) => !RESERVED_SLUGS.has(s), "Este endereço é reservado");

export function slugify(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export async function listCompanies() {
  return db
    .select({
      id: schema.companies.id,
      slug: schema.companies.slug,
      name: schema.companies.name,
      status: schema.companies.status,
      plan: schema.companies.plan,
      extraUsers: schema.companies.extraUsers,
      paidUntil: schema.companies.paidUntil,
      siteEnabled: schema.companies.siteEnabled,
      createdAt: schema.companies.createdAt,
      users: sql<number>`(select count(*) from memberships m where m.company_id = "companies"."id" and m.active)::int`,
      budgets: sql<number>`(select count(*) from budgets b where b.company_id = "companies"."id")::int`,
      lastBudget: sql<Date | null>`(select max(created_at) from budgets b where b.company_id = "companies"."id")`,
      owner: sql<string | null>`(select u.email from memberships m join users u on u.id = m.user_id where m.company_id = "companies"."id" and m.role = 'OWNER' order by m.created_at limit 1)`,
    })
    .from(schema.companies)
    .orderBy(desc(schema.companies.createdAt));
}

const createSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da empresa").max(80),
  slug: slugSchema,
  ownerName: z.string().trim().min(2, "Informe o nome do responsável").max(100).transform(formatPersonName),
  ownerEmail: z.string().trim().toLowerCase().email("E-mail inválido").max(120),
  /** Catálogos prontos a colocar na empresa (drywall, pintura, pisos…). Vazio = começa sem catálogo. */
  areas: z.array(z.string().max(20)).max(10).default(["drywall"]),
  siteEnabled: z.boolean().default(false),
});

export async function createCompany(actor: { userId: string }, raw: unknown) {
  const input = createSchema.parse(raw);
  const [slugTaken] = await db.select({ id: schema.companies.id }).from(schema.companies).where(eq(schema.companies.slug, input.slug));
  if (slugTaken) throw new ActionError("Este endereço já está em uso.");
  const [existingUser] = await db.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${input.ownerEmail}`);
  const password = existingUser ? null : tempPassword();

  const companyId = await db.transaction(async (tx) => {
    const [c] = await tx.insert(schema.companies).values({ name: input.name, slug: input.slug, siteEnabled: input.siteEnabled }).returning({ id: schema.companies.id });
    await tx.insert(schema.companySettings).values({
      companyId: c.id,
      content: { seo: { title: input.name } },
    });
    let userId = existingUser?.id;
    if (!userId) {
      const [u] = await tx
        .insert(schema.users)
        .values({ email: input.ownerEmail, name: input.ownerName, passwordHash: await hashPassword(password!), mustChangePassword: true })
        .returning({ id: schema.users.id });
      userId = u.id;
    }
    await createDefaultDepartments(tx, c.id);
    const [adm] = await tx.select({ id: schema.departments.id }).from(schema.departments).where(sql`${schema.departments.companyId} = ${c.id} and ${schema.departments.name} = 'Administrativo'`);
    await tx.insert(schema.memberships).values({ userId, companyId: c.id, role: "OWNER", employeeCode: "0001", departmentId: adm?.id ?? null });
    for (const k of input.areas) {
      const tpl = templateByKey(k);
      if (tpl) await syncTemplate(tx, c.id, tpl);
    }
    return c.id;
  });
  await audit({ userId: actor.userId, companyId }, "platform.company.create", "company", companyId, { slug: input.slug });
  return { companyId, password, existingUser: !!existingUser };
}

const updateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: slugSchema,
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

export async function updateCompany(actor: { userId: string }, id: string, raw: unknown) {
  const input = updateSchema.parse(raw);
  const [taken] = await db.select({ id: schema.companies.id }).from(schema.companies).where(eq(schema.companies.slug, input.slug));
  if (taken && taken.id !== id) throw new ActionError("Este endereço já está em uso.");
  const r = await db.update(schema.companies).set({ ...input, updatedAt: new Date() }).where(eq(schema.companies.id, id)).returning({ id: schema.companies.id });
  if (!r.length) throw new ActionError("Empresa não encontrada.");
  if (input.status === "SUSPENDED") {
    await db.execute(sql`delete from sessions where company_id = ${id}`);
  }
  await audit({ userId: actor.userId, companyId: id }, "platform.company.update", "company", id, input);
}

const billingSchema = z.object({
  plan: z.enum(["ESSENCIAL", "PROFISSIONAL", "EMPRESA"]),
  extraUsers: z.coerce.number().int().min(0).max(1000).default(0),
  paidUntil: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).transform((v) => v || null),
  billingNote: z.string().trim().max(1000).default(""),
  siteEnabled: z.boolean().default(false),
});

/** Plano, usuários extras e cobrança manual (até integrar um meio de pagamento). */
export async function updateBilling(actor: { userId: string }, id: string, raw: unknown) {
  const input = billingSchema.parse(raw);
  const r = await db.update(schema.companies).set({ ...input, updatedAt: new Date() }).where(eq(schema.companies.id, id)).returning({ id: schema.companies.id });
  if (!r.length) throw new ActionError("Empresa não encontrada.");
  await audit({ userId: actor.userId, companyId: id }, "platform.company.billing", "company", id, input);
}

/** Ativar ou suspender rápido (suspensa: ninguém entra e o site sai do ar). */
export async function setCompanyStatus(actor: { userId: string }, id: string, status: "ACTIVE" | "SUSPENDED") {
  const r = await db.update(schema.companies).set({ status, updatedAt: new Date() }).where(eq(schema.companies.id, id)).returning({ id: schema.companies.id });
  if (!r.length) throw new ActionError("Empresa não encontrada.");
  if (status === "SUSPENDED") await db.execute(sql`delete from sessions where company_id = ${id}`);
  await audit({ userId: actor.userId, companyId: id }, status === "SUSPENDED" ? "platform.company.suspend" : "platform.company.activate", "company", id);
}

export async function resetOwnerPassword(actor: { userId: string }, companyId: string) {
  const [owner] = await db
    .select({ userId: schema.memberships.userId })
    .from(schema.memberships)
    .where(sql`${schema.memberships.companyId} = ${companyId} and ${schema.memberships.role} = 'OWNER'`)
    .orderBy(schema.memberships.createdAt)
    .limit(1);
  if (!owner) throw new ActionError("Empresa sem administrador.");
  const password = tempPassword();
  await db.update(schema.users).set({ passwordHash: await hashPassword(password), mustChangePassword: true }).where(eq(schema.users.id, owner.userId));
  await destroyAllSessionsOf(owner.userId);
  await audit({ userId: actor.userId, companyId }, "platform.owner.reset_password", "user", owner.userId);
  const [u] = await db.select({ email: schema.users.email, name: schema.users.name }).from(schema.users).where(eq(schema.users.id, owner.userId));
  return { password, email: u.email, name: u.name };
}
