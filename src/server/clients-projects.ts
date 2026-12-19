import "server-only";
import { formatPersonName } from "@/lib/br";
import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { z } from "zod";
import { cepOptional, documentOptional, phoneOptional } from "@/lib/br-fields";
import { db, schema } from "@/db";
import { ActionError, type CompanyCtx } from "./auth";
import { audit } from "./audit";
import { budgetScope } from "./budgets";
import { assertCan, can } from "./permissions";

/* ------------------------------- clientes ------------------------------- */

export async function listClients(ctx: CompanyCtx, q = "", limit = 50) {
  await assertCan(ctx, "clients");
  const conds = [eq(schema.clients.companyId, ctx.companyId)];
  if (q.trim()) {
    const like = `%${q.trim().replace(/[%_\\]/g, (m) => "\\" + m)}%`;
    conds.push(or(ilike(schema.clients.name, like), ilike(schema.clients.email, like), ilike(schema.clients.phone, like), ilike(schema.clients.document, like))!);
  }
  return db
    .select({
      id: schema.clients.id,
      name: schema.clients.name,
      email: schema.clients.email,
      phone: schema.clients.phone,
      document: schema.clients.document,
      address: schema.clients.address,
      createdAt: schema.clients.createdAt,
      budgets: sql<number>`(select count(*) from budgets where budgets.client_id = "clients"."id")::int`,
    })
    .from(schema.clients)
    .where(and(...conds))
    .orderBy(asc(schema.clients.name))
    .limit(limit);
}

export async function getClient(ctx: CompanyCtx, id: string) {
  if (!(await can(ctx, "clients"))) return null;
  if (!z.string().uuid().safeParse(id).success) return null;
  const [c] = await db.select().from(schema.clients).where(and(eq(schema.clients.id, id), eq(schema.clients.companyId, ctx.companyId)));
  return c ?? null;
}

const clientSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, "Informe o nome").max(120).transform(formatPersonName),
  email: z.union([z.literal(""), z.string().trim().toLowerCase().email("E-mail inválido").max(120)]).default(""),
  phone: phoneOptional,
  document: documentOptional,
  notes: z.string().trim().max(2000).default(""),
  address: z
    .object({
      zip: cepOptional,
      street: z.string().trim().max(160).optional(),
      number: z.string().trim().max(20).optional(),
      complement: z.string().trim().max(80).optional(),
      district: z.string().trim().max(80).optional(),
      city: z.string().trim().max(80).optional(),
      state: z.string().trim().max(2).optional(),
    })
    .default({}),
});

export async function saveClient(ctx: CompanyCtx, raw: unknown) {
  await assertCan(ctx, "clients");
  const { id, ...data } = clientSchema.parse(raw);
  if (id) {
    const r = await db
      .update(schema.clients)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(schema.clients.id, id), eq(schema.clients.companyId, ctx.companyId)))
      .returning({ id: schema.clients.id });
    if (!r.length) throw new ActionError("Cliente não encontrado.");
    await audit(ctx, "client.update", "client", id);
    return { id };
  }
  const [r] = await db.insert(schema.clients).values({ ...data, companyId: ctx.companyId }).returning({ id: schema.clients.id });
  await audit(ctx, "client.create", "client", r.id);
  return r;
}

/* -------------------------------- obras -------------------------------- */

const p = schema.projects;

/** Colaborador vê obras em que é responsável ou que vieram de orçamentos dele. */
async function projectScope(ctx: CompanyCtx) {
  const company = eq(p.companyId, ctx.companyId);
  if (ctx.role === "OWNER") return company;
  const visibleBudgets = db.select({ id: schema.budgets.id }).from(schema.budgets).where(await budgetScope(ctx));
  return and(company, or(eq(p.responsibleId, ctx.userId), inArray(p.budgetId, visibleBudgets)))!;
}

export async function listProjects(ctx: CompanyCtx, status?: string) {
  const conds = [await projectScope(ctx)];
  if (status && ["IN_PROGRESS", "PAUSED", "DONE", "CANCELLED"].includes(status)) conds.push(eq(p.status, status as "IN_PROGRESS"));
  return db
    .select({
      id: p.id,
      name: p.name,
      status: p.status,
      startDate: p.startDate,
      endDate: p.endDate,
      createdAt: p.createdAt,
      clientName: schema.clients.name,
      responsibleName: schema.users.name,
      total: sql<number>`(select count(*) from project_stages s where s.project_id = "projects"."id")::int`,
      done: sql<number>`(select count(*) from project_stages s where s.project_id = "projects"."id" and s.done)::int`,
    })
    .from(p)
    .innerJoin(schema.clients, eq(schema.clients.id, p.clientId))
    .leftJoin(schema.users, eq(schema.users.id, p.responsibleId))
    .where(and(...conds))
    .orderBy(desc(p.createdAt));
}

export async function getProject(ctx: CompanyCtx, id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const [row] = await db
    .select()
    .from(p)
    .where(and(await projectScope(ctx), eq(p.id, id)));
  if (!row) return null;
  const [client] = await db.select().from(schema.clients).where(eq(schema.clients.id, row.clientId));
  const stages = await db.select().from(schema.projectStages).where(eq(schema.projectStages.projectId, id)).orderBy(asc(schema.projectStages.sortOrder));
  const [budget] = row.budgetId
    ? await db.select({ id: schema.budgets.id, number: schema.budgets.number, totalCents: schema.budgets.totalCents }).from(schema.budgets).where(eq(schema.budgets.id, row.budgetId))
    : [];
  const [canceller] = row.cancelledById ? await db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, row.cancelledById)) : [];
  return { ...row, client, stages, budget: budget ?? null, cancelledByName: canceller?.name ?? null };
}

const canManageProjects = (ctx: CompanyCtx) => ctx.role !== "COLLABORATOR";

async function assertProject(ctx: CompanyCtx, id: string) {
  const proj = await getProject(ctx, id);
  if (!proj) throw new ActionError("Obra não encontrada.");
  return proj;
}

export async function toggleStage(ctx: CompanyCtx, projectId: string, stageId: string, done: boolean) {
  const proj = await assertProject(ctx, projectId);
  if (!canManageProjects(ctx) && proj.responsibleId !== ctx.userId) throw new ActionError("Sem permissão para atualizar esta obra.");
  await assertCan(ctx, "projectUpdates");
  await db
    .update(schema.projectStages)
    .set({ done, doneAt: done ? new Date() : null })
    .where(and(eq(schema.projectStages.id, stageId), eq(schema.projectStages.projectId, projectId), eq(schema.projectStages.companyId, ctx.companyId)));
  await db.update(p).set({ updatedAt: new Date() }).where(and(eq(p.id, projectId), eq(p.companyId, ctx.companyId)));
}

const projectUpdateSchema = z.object({
  name: z.string().trim().min(2).max(160),
  status: z.enum(["IN_PROGRESS", "PAUSED", "DONE", "CANCELLED"]),
  responsibleId: z.string().uuid().nullable(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().or(z.literal("").transform(() => null)),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().or(z.literal("").transform(() => null)),
  notes: z.string().trim().max(3000).default(""),
  workDays: z.array(z.number().int().min(0).max(6)).min(1, "Escolha ao menos um dia de trabalho").max(7).optional(),
  workStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  workEnd: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  siteType: z.string().trim().max(40).optional(),
  siteNotes: z.string().trim().max(600).optional(),
  cancelReason: z.string().trim().max(1000).optional(),
  stages: z.array(z.object({ id: z.string().uuid().optional(), name: z.string().trim().min(1).max(100), description: z.string().trim().max(300).default(""), done: z.boolean().default(false) })).max(60),
});

export async function updateProject(ctx: CompanyCtx, id: string, raw: unknown) {
  if (!canManageProjects(ctx)) throw new ActionError("Somente gestores editam obras.");
  const current = await assertProject(ctx, id);
  const input = projectUpdateSchema.parse(raw);
  if (input.startDate && input.endDate && input.endDate < input.startDate) throw new ActionError("O término previsto não pode ser antes do início.");
  if (input.workDays) input.workDays = [...new Set(input.workDays)].sort();
  // Cancelar exige justificativa; reativar limpa o cancelamento (a justificativa antiga fica na auditoria).
  let cancel: { cancelReason: string | null; cancelledAt: Date | null; cancelledById: string | null } | Record<string, never> = {};
  if (input.status === "CANCELLED" && current.status !== "CANCELLED") {
    const reason = (input.cancelReason ?? "").trim();
    if (reason.length < 10) throw new ActionError("Para cancelar a obra, escreva a justificativa (pelo menos 10 caracteres).");
    cancel = { cancelReason: reason, cancelledAt: new Date(), cancelledById: ctx.userId };
  } else if (input.status !== "CANCELLED" && current.status === "CANCELLED") {
    cancel = { cancelReason: null, cancelledAt: null, cancelledById: null };
  }
  if (input.responsibleId) {
    const [m] = await db
      .select({ id: schema.memberships.id })
      .from(schema.memberships)
      .where(and(eq(schema.memberships.companyId, ctx.companyId), eq(schema.memberships.userId, input.responsibleId)));
    if (!m) throw new ActionError("Responsável inválido.");
  }
  // Concluída: guarda a data (o link de acompanhamento do cliente expira contando daqui).
  const finished =
    input.status === "DONE" && current.status !== "DONE" ? { finishedAt: new Date() } : input.status !== "DONE" && current.status === "DONE" ? { finishedAt: null } : {};
  const paused =
    input.status === "PAUSED" && current.status !== "PAUSED" ? { pausedAt: new Date() } : input.status !== "PAUSED" && current.status === "PAUSED" ? { pausedAt: null, pauseReason: null } : {};
  await db.transaction(async (tx) => {
    const { stages, cancelReason: _c, ...data } = input;
    await tx
      .update(p)
      .set({ ...data, ...cancel, ...finished, ...paused, updatedAt: new Date() })
      .where(and(eq(p.id, id), eq(p.companyId, ctx.companyId)));
    // Atualiza as etapas mantendo o id das que já existem (as fotos ficam ligadas a elas).
    const existing = await tx.select().from(schema.projectStages).where(eq(schema.projectStages.projectId, id));
    const keep = new Set(stages.map((st) => st.id).filter((x): x is string => !!x && existing.some((e) => e.id === x)));
    const removed = existing.filter((e) => !keep.has(e.id)).map((e) => e.id);
    if (removed.length) await tx.delete(schema.projectStages).where(and(inArray(schema.projectStages.id, removed), eq(schema.projectStages.companyId, ctx.companyId)));
    for (const [i, st] of stages.entries()) {
      const prev = st.id && keep.has(st.id) ? existing.find((e) => e.id === st.id) : undefined;
      const values = { name: st.name, description: st.description, sortOrder: i, done: st.done, doneAt: st.done ? (prev?.doneAt ?? new Date()) : null };
      if (prev) await tx.update(schema.projectStages).set(values).where(eq(schema.projectStages.id, prev.id));
      else await tx.insert(schema.projectStages).values({ ...values, companyId: ctx.companyId, projectId: id });
    }
  });
  if (input.status === "CANCELLED" && current.status !== "CANCELLED") {
    await audit(ctx, "project.cancel", "project", id, { reason: input.cancelReason });
  } else if (input.status !== "CANCELLED" && current.status === "CANCELLED") {
    await audit(ctx, "project.reopen", "project", id, { previousReason: current.cancelReason });
  } else {
    await audit(ctx, "project.update", "project", id);
  }
}

export async function listMembers(companyId: string) {
  return db
    .select({ id: schema.users.id, name: schema.users.name, role: schema.memberships.role })
    .from(schema.memberships)
    .innerJoin(schema.users, eq(schema.users.id, schema.memberships.userId))
    .where(and(eq(schema.memberships.companyId, companyId), eq(schema.memberships.active, true), eq(schema.users.active, true)))
    .orderBy(asc(schema.users.name));
}

/** Pausar ou retomar a obra (gestor e dono). O motivo fica registrado para a equipe. */
export async function setProjectPaused(ctx: CompanyCtx, id: string, pause: boolean, reason = "") {
  if (!canManageProjects(ctx)) throw new ActionError("Somente gestores pausam ou retomam obras.");
  const proj = await assertProject(ctx, id);
  if (pause && proj.status !== "IN_PROGRESS") throw new ActionError("Só obras em andamento podem ser pausadas.");
  if (!pause && proj.status !== "PAUSED") throw new ActionError("A obra não está pausada.");
  const why = z.string().trim().max(500).parse(reason ?? "");
  await db
    .update(p)
    .set(pause ? { status: "PAUSED", pausedAt: new Date(), pauseReason: why || null, updatedAt: new Date() } : { status: "IN_PROGRESS", pausedAt: null, pauseReason: null, updatedAt: new Date() })
    .where(and(eq(p.id, proj.id), eq(p.companyId, ctx.companyId)));
  await audit(ctx, pause ? "project.pause" : "project.resume", "project", proj.id, pause ? { reason: why } : { pausedSince: proj.pausedAt });
}

/** Exclui a obra (só o administrador), com etapas e fotos. Fica no histórico de exclusões. */
export async function deleteProject(ctx: CompanyCtx, id: string) {
  if (ctx.role !== "OWNER") throw new ActionError("Somente o administrador exclui obras.");
  const proj = await assertProject(ctx, id);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.projectPhotos).where(eq(schema.projectPhotos.projectId, id));
  await db.delete(p).where(and(eq(p.id, id), eq(p.companyId, ctx.companyId)));
  await audit(ctx, "project.delete", "project", id, {
    name: proj.name,
    client: proj.client?.name ?? "",
    status: proj.status,
    photos: Number(n),
    stagesDone: proj.stages.filter((s) => s.done).length,
    stages: proj.stages.length,
  });
}
