import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { ActionError, destroyAllSessionsOf, hashPassword, type CompanyCtx } from "./auth";
import { audit } from "./audit";
import { tempPassword } from "./crypto";

export async function listTeam(companyId: string) {
  const rows = await db
    .select({
      userId: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      userActive: schema.users.active,
      role: schema.memberships.role,
      active: schema.memberships.active,
      managerUserId: schema.memberships.managerUserId,
      mustChangePassword: schema.users.mustChangePassword,
      lastLogin: sql<Date | null>`(select max(created_at) from sessions s where s.user_id = "users"."id")`,
    })
    .from(schema.memberships)
    .innerJoin(schema.users, eq(schema.users.id, schema.memberships.userId))
    .where(eq(schema.memberships.companyId, companyId))
    .orderBy(asc(schema.memberships.role), asc(schema.users.name));
  return rows.map((r) => ({ ...r, managerName: rows.find((x) => x.userId === r.managerUserId)?.name ?? null }));
}

const memberSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome").max(100),
  email: z.string().trim().toLowerCase().email("E-mail inválido").max(120),
  role: z.enum(["OWNER", "MANAGER", "COLLABORATOR"]),
  managerUserId: z.string().uuid().nullable().optional(),
});

async function assertManager(companyId: string, managerUserId: string | null | undefined) {
  if (!managerUserId) return null;
  const [m] = await db
    .select({ id: schema.memberships.userId })
    .from(schema.memberships)
    .where(
      and(
        eq(schema.memberships.companyId, companyId),
        eq(schema.memberships.userId, managerUserId),
        sql`${schema.memberships.role} in ('MANAGER','OWNER')`,
      ),
    );
  if (!m) throw new ActionError("Gestor inválido.");
  return m.id;
}

export async function createMember(ctx: CompanyCtx, raw: unknown) {
  const input = memberSchema.parse(raw);
  const managerUserId = input.role === "COLLABORATOR" ? await assertManager(ctx.companyId, input.managerUserId) : null;
  const [exists] = await db.select({ id: schema.users.id }).from(schema.users).where(sql`lower(${schema.users.email}) = ${input.email}`);
  if (exists) throw new ActionError("Já existe uma conta com este e-mail.");
  const password = tempPassword();
  const passwordHash = await hashPassword(password);
  const userId = await db.transaction(async (tx) => {
    const [u] = await tx
      .insert(schema.users)
      .values({ email: input.email, name: input.name, passwordHash, mustChangePassword: true })
      .returning({ id: schema.users.id });
    await tx.insert(schema.memberships).values({ userId: u.id, companyId: ctx.companyId, role: input.role, managerUserId });
    return u.id;
  });
  await audit(ctx, "member.create", "user", userId, { role: input.role });
  return { userId, password };
}

const updateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  role: z.enum(["OWNER", "MANAGER", "COLLABORATOR"]),
  managerUserId: z.string().uuid().nullable().optional(),
  active: z.boolean(),
});

async function ownersLeft(companyId: string, exceptUserId: string) {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.memberships)
    .where(
      and(
        eq(schema.memberships.companyId, companyId),
        eq(schema.memberships.role, "OWNER"),
        eq(schema.memberships.active, true),
        sql`${schema.memberships.userId} <> ${exceptUserId}`,
      ),
    );
  return Number(r.n);
}

export async function updateMember(ctx: CompanyCtx, userId: string, raw: unknown) {
  const input = updateSchema.parse(raw);
  const [m] = await db
    .select()
    .from(schema.memberships)
    .where(and(eq(schema.memberships.companyId, ctx.companyId), eq(schema.memberships.userId, userId)));
  if (!m) throw new ActionError("Pessoa não encontrada.");
  if (userId === ctx.userId && (!input.active || input.role !== "OWNER")) {
    throw new ActionError("Você não pode desativar nem rebaixar a própria conta.");
  }
  if (m.role === "OWNER" && (input.role !== "OWNER" || !input.active) && (await ownersLeft(ctx.companyId, userId)) === 0) {
    throw new ActionError("A empresa precisa de pelo menos um administrador ativo.");
  }
  const managerUserId = input.role === "COLLABORATOR" ? await assertManager(ctx.companyId, input.managerUserId) : null;
  if (managerUserId === userId) throw new ActionError("A pessoa não pode ser gestora de si mesma.");
  await db.transaction(async (tx) => {
    await tx
      .update(schema.memberships)
      .set({ role: input.role, managerUserId, active: input.active })
      .where(eq(schema.memberships.id, m.id));
    // Só altera o nome se a pessoa pertence apenas a esta empresa.
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(schema.memberships).where(eq(schema.memberships.userId, userId));
    if (Number(n) === 1) await tx.update(schema.users).set({ name: input.name, updatedAt: new Date() }).where(eq(schema.users.id, userId));
    if (m.role !== "COLLABORATOR" && input.role === "COLLABORATOR") {
      await tx.update(schema.memberships).set({ managerUserId: null }).where(and(eq(schema.memberships.companyId, ctx.companyId), eq(schema.memberships.managerUserId, userId)));
    }
  });
  if (!input.active) await destroyAllSessionsOf(userId);
  await audit(ctx, "member.update", "user", userId, { role: input.role, active: input.active });
}

export async function resetMemberPassword(ctx: CompanyCtx, userId: string) {
  const [m] = await db
    .select({ id: schema.memberships.id })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.companyId, ctx.companyId), eq(schema.memberships.userId, userId)));
  if (!m) throw new ActionError("Pessoa não encontrada.");
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.memberships).where(eq(schema.memberships.userId, userId));
  if (Number(n) > 1) throw new ActionError("Esta conta participa de outra empresa. Peça ao suporte da plataforma para redefinir.");
  const password = tempPassword();
  await db
    .update(schema.users)
    .set({ passwordHash: await hashPassword(password), mustChangePassword: true, updatedAt: new Date() })
    .where(eq(schema.users.id, userId));
  await destroyAllSessionsOf(userId);
  await audit(ctx, "member.reset_password", "user", userId);
  return { password };
}
