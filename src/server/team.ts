import "server-only";
import { formatPersonName } from "@/lib/br";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { ActionError, destroyAllSessionsOf, hashPassword, type CompanyCtx } from "./auth";
import { audit } from "./audit";
import { tempPassword } from "./crypto";
import { assertFeature, assertUserSlot } from "./plan";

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
      departmentId: schema.memberships.departmentId,
      departmentName: schema.departments.name,
      employeeCode: schema.memberships.employeeCode,
      jobTitle: schema.memberships.jobTitle,
      createdAt: schema.memberships.createdAt,
      mustChangePassword: schema.users.mustChangePassword,
      lastLogin: schema.users.lastLoginAt,
      startDate: schema.memberships.startDate,
    })
    .from(schema.memberships)
    .innerJoin(schema.users, eq(schema.users.id, schema.memberships.userId))
    .leftJoin(schema.departments, eq(schema.departments.id, schema.memberships.departmentId))
    .where(eq(schema.memberships.companyId, companyId))
    .orderBy(asc(schema.memberships.role), asc(schema.users.name));
  return rows.map((r) => ({ ...r, managerName: rows.find((x) => x.userId === r.managerUserId)?.name ?? null }));
}

const employeeCode = z
  .string()
  .trim()
  .max(20, "Matrícula muito longa")
  .regex(/^[A-Za-z0-9._-]*$/, "Use só letras, números, ponto, hífen ou sublinhado na matrícula")
  .optional();

const dateField = z
  .union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")])
  .nullable()
  .optional()
  .transform((v) => v || null);

const memberSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome").max(100).transform(formatPersonName),
  email: z.string().trim().toLowerCase().email("E-mail inválido").max(120),
  role: z.enum(["OWNER", "MANAGER", "COLLABORATOR"]),
  managerUserId: z.string().uuid().nullable().optional(),
  departmentId: z.string().uuid().nullable().optional(),
  employeeCode,
  jobTitle: z.string().trim().max(60).default(""),
  startDate: dateField,
});

/* ----------------------------- departamentos ----------------------------- */

export async function listDepartments(companyId: string, onlyActive = false) {
  const conds = [eq(schema.departments.companyId, companyId)];
  if (onlyActive) conds.push(eq(schema.departments.active, true));
  return db
    .select({
      id: schema.departments.id,
      name: schema.departments.name,
      active: schema.departments.active,
      sortOrder: schema.departments.sortOrder,
      people: sql<number>`(select count(*) from memberships m where m.department_id = "departments"."id" and m.active)::int`,
    })
    .from(schema.departments)
    .where(and(...conds))
    .orderBy(asc(schema.departments.sortOrder), asc(schema.departments.name));
}

const departmentSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, "Nome muito curto").max(60),
  active: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export async function saveDepartment(ctx: CompanyCtx, raw: unknown) {
  const { id, ...data } = departmentSchema.parse(raw);
  try {
    if (id) {
      const r = await db
        .update(schema.departments)
        .set(data)
        .where(and(eq(schema.departments.id, id), eq(schema.departments.companyId, ctx.companyId)))
        .returning({ id: schema.departments.id });
      if (!r.length) throw new ActionError("Departamento não encontrado.");
    } else {
      await db.insert(schema.departments).values({ ...data, companyId: ctx.companyId });
    }
  } catch (e) {
    if (isUniqueViolation(e)) throw new ActionError("Já existe um departamento com esse nome.");
    throw e;
  }
  await audit(ctx, id ? "department.update" : "department.create", "department", id ?? "", { name: data.name });
}

export async function deleteDepartment(ctx: CompanyCtx, id: string) {
  // As pessoas do departamento ficam sem departamento (não são apagadas).
  await db.delete(schema.departments).where(and(eq(schema.departments.id, id), eq(schema.departments.companyId, ctx.companyId)));
  await audit(ctx, "department.delete", "department", id);
}

async function assertDepartment(companyId: string, departmentId: string | null | undefined) {
  if (!departmentId) return null;
  const [d] = await db
    .select({ id: schema.departments.id })
    .from(schema.departments)
    .where(and(eq(schema.departments.id, departmentId), eq(schema.departments.companyId, companyId)));
  if (!d) throw new ActionError("Departamento inválido.");
  return d.id;
}

/** Próxima matrícula livre: maior matrícula só com números + 1, com 4 dígitos (0001, 0002...). */
export async function nextEmployeeCode(companyId: string) {
  const [r] = await db
    .select({ n: sql<number>`coalesce(max(case when ${schema.memberships.employeeCode} ~ '^[0-9]{1,9}$' then ${schema.memberships.employeeCode}::int end), 0) + 1` })
    .from(schema.memberships)
    .where(eq(schema.memberships.companyId, companyId));
  return String(Number(r.n)).padStart(4, "0");
}

function isUniqueViolation(e: unknown) {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}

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
  await assertUserSlot(ctx.companyId);
  if (input.role === "MANAGER") await assertFeature(ctx.companyId, "managers");
  const managerUserId = input.role === "COLLABORATOR" ? await assertManager(ctx.companyId, input.managerUserId) : null;
  const departmentId = await assertDepartment(ctx.companyId, input.departmentId);
  const employeeCode = input.employeeCode || (await nextEmployeeCode(ctx.companyId));
  const [exists] = await db.select({ id: schema.users.id }).from(schema.users).where(sql`lower(${schema.users.email}) = ${input.email}`);
  if (exists) throw new ActionError("Já existe uma conta com este e-mail.");
  const password = tempPassword();
  const passwordHash = await hashPassword(password);
  const userId = await db.transaction(async (tx) => {
    const [u] = await tx
      .insert(schema.users)
      .values({ email: input.email, name: input.name, passwordHash, mustChangePassword: true })
      .returning({ id: schema.users.id });
    await tx.insert(schema.memberships).values({ userId: u.id, companyId: ctx.companyId, role: input.role, managerUserId, departmentId, employeeCode, jobTitle: input.jobTitle, startDate: input.startDate });
    return u.id;
  }).catch((e) => {
    if (isUniqueViolation(e)) throw new ActionError(`A matrícula ${employeeCode} já está em uso.`);
    throw e;
  });
  await audit(ctx, "member.create", "user", userId, { role: input.role });
  return { userId, password, employeeCode, email: input.email, name: input.name };
}

const updateSchema = z.object({
  name: z.string().trim().min(2).max(100).transform(formatPersonName),
  role: z.enum(["OWNER", "MANAGER", "COLLABORATOR"]),
  managerUserId: z.string().uuid().nullable().optional(),
  departmentId: z.string().uuid().nullable().optional(),
  employeeCode,
  jobTitle: z.string().trim().max(60).default(""),
  startDate: dateField,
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
  if (input.active && !m.active) await assertUserSlot(ctx.companyId);
  if (input.role === "MANAGER" && m.role !== "MANAGER") await assertFeature(ctx.companyId, "managers");
  if (userId === ctx.userId && (!input.active || input.role !== "OWNER")) {
    throw new ActionError("Você não pode desativar nem rebaixar a própria conta.");
  }
  if (m.role === "OWNER" && (input.role !== "OWNER" || !input.active) && (await ownersLeft(ctx.companyId, userId)) === 0) {
    throw new ActionError("A empresa precisa de pelo menos um administrador ativo.");
  }
  const managerUserId = input.role === "COLLABORATOR" ? await assertManager(ctx.companyId, input.managerUserId) : null;
  if (managerUserId === userId) throw new ActionError("A pessoa não pode ser gestora de si mesma.");
  const departmentId = await assertDepartment(ctx.companyId, input.departmentId);
  const employeeCode = input.employeeCode || m.employeeCode || (await nextEmployeeCode(ctx.companyId));
  await db.transaction(async (tx) => {
    await tx
      .update(schema.memberships)
      .set({ role: input.role, managerUserId, active: input.active, departmentId, employeeCode, jobTitle: input.jobTitle, startDate: input.startDate })
      .where(eq(schema.memberships.id, m.id));
    // Só altera o nome se a pessoa pertence apenas a esta empresa.
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(schema.memberships).where(eq(schema.memberships.userId, userId));
    if (Number(n) === 1) await tx.update(schema.users).set({ name: input.name, updatedAt: new Date() }).where(eq(schema.users.id, userId));
    if (m.role !== "COLLABORATOR" && input.role === "COLLABORATOR") {
      await tx.update(schema.memberships).set({ managerUserId: null }).where(and(eq(schema.memberships.companyId, ctx.companyId), eq(schema.memberships.managerUserId, userId)));
    }
  }).catch((e) => {
    if (isUniqueViolation(e)) throw new ActionError(`A matrícula ${employeeCode} já está em uso.`);
    throw e;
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
  const [u] = await db.select({ email: schema.users.email, name: schema.users.name }).from(schema.users).where(eq(schema.users.id, userId));
  return { password, email: u.email, name: u.name };
}
