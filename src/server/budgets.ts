import "server-only";
import { formatPersonName } from "@/lib/br";
import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, gte, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { cepOptional, documentOptional, phoneOptional, phoneRequired } from "@/lib/br-fields";
import { db, schema, type Tx } from "@/db";
import { ActionError, type CompanyCtx } from "./auth";
import { audit } from "./audit";
import { randomToken, sha256 } from "./crypto";
import { calculateBudget, round2 } from "@/lib/calc";
import { EDITABLE, STATUS_GROUPS, type BudgetStatus } from "@/lib/budget-status";
import { parseBusiness } from "@/lib/site-schema";
import { assertCan, can } from "./permissions";

const b = schema.budgets;

/* ------------------------------------------------------------------ */
/* Visibilidade                                                        */
/* ------------------------------------------------------------------ */

/** IDs dos colaboradores que respondem ao gestor. */
async function teamOf(ctx: CompanyCtx): Promise<string[]> {
  const rows = await db
    .select({ id: schema.memberships.userId })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.companyId, ctx.companyId), eq(schema.memberships.managerUserId, ctx.userId)));
  return rows.map((r) => r.id);
}

/**
 * Filtro aplicado a TODA consulta de orçamento:
 * - Administrador: todos da empresa.
 * - Gestor: os próprios, os da equipe e os pedidos do site ainda sem responsável.
 * - Colaborador: os que criou ou que estão com ele.
 */
export async function budgetScope(ctx: CompanyCtx): Promise<SQL> {
  const company = eq(b.companyId, ctx.companyId);
  if (ctx.role === "OWNER") return company;
  if (ctx.role === "MANAGER") {
    const ids = [ctx.userId, ...(await teamOf(ctx))];
    return and(
      company,
      or(inArray(b.createdById, ids), inArray(b.assignedToId, ids), and(eq(b.status, "REQUEST"), isNull(b.assignedToId))),
    )!;
  }
  // Colaborador só vê orçamentos se a empresa liberar.
  if (!(await can(ctx, "budgets"))) return sql`false`;
  return and(company, or(eq(b.createdById, ctx.userId), eq(b.assignedToId, ctx.userId)))!;
}

export const canApprove = (ctx: CompanyCtx) => ctx.role === "OWNER" || ctx.role === "MANAGER";

/* ------------------------------------------------------------------ */
/* Leitura                                                             */
/* ------------------------------------------------------------------ */

export type BudgetFilters = {
  status?: string;
  q?: string;
  days?: number;
  page?: number;
};

export async function listBudgets(ctx: CompanyCtx, f: BudgetFilters = {}) {
  const scope = await budgetScope(ctx);
  const conds: SQL[] = [scope];
  if (f.status === "EXPIRED") {
    conds.push(eq(b.status, "SENT"), sql`${b.expiresAt} < now()`);
  } else if (f.status === "open") conds.push(inArray(b.status, STATUS_GROUPS.open));
  else if (f.status && f.status !== "all") conds.push(eq(b.status, f.status as BudgetStatus));
  if (f.days && f.days > 0) conds.push(gte(b.createdAt, new Date(Date.now() - f.days * 86400_000)));
  if (f.q) {
    const q = `%${f.q.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
    const asNumber = Number(f.q.replace(/\D/g, ""));
    conds.push(
      or(
        ilike(schema.clients.name, q),
        ilike(schema.clients.email, q),
        ilike(schema.clients.phone, q),
        ilike(b.serviceName, q),
        ...(asNumber ? [eq(b.number, asNumber)] : []),
      )!,
    );
  }
  const pageSize = 25;
  const page = Math.max(1, f.page ?? 1);
  const rows = await db
    .select({
      id: b.id,
      number: b.number,
      status: b.status,
      expiresAt: b.expiresAt,
      totalCents: b.totalCents,
      serviceName: b.serviceName,
      quantity: b.quantity,
      serviceUnit: b.serviceUnit,
      unknownQuantity: b.unknownQuantity,
      serviceCount: b.serviceCount,
      createdAt: b.createdAt,
      source: b.source,
      viewedAt: b.viewedAt,
      clientName: schema.clients.name,
      clientPhone: schema.clients.phone,
      ownerName: schema.users.name,
    })
    .from(b)
    .innerJoin(schema.clients, eq(schema.clients.id, b.clientId))
    .leftJoin(schema.users, eq(schema.users.id, sql`coalesce(${b.assignedToId}, ${b.createdById})`))
    .where(and(...conds))
    .orderBy(desc(b.createdAt))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);
  return { rows: rows.slice(0, pageSize), hasMore: rows.length > pageSize, page };
}

export async function getBudget(ctx: CompanyCtx, id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const scope = await budgetScope(ctx);
  const [row] = await db.select().from(b).where(and(scope, eq(b.id, id))).limit(1);
  if (!row) return null;
  return loadBudgetDetails(row);
}

async function loadBudgetDetails(row: typeof b.$inferSelect) {
  const [client] = await db.select().from(schema.clients).where(eq(schema.clients.id, row.clientId));
  const items = await db
    .select()
    .from(schema.budgetItems)
    .where(eq(schema.budgetItems.budgetId, row.id))
    .orderBy(asc(schema.budgetItems.sortOrder));
  const svcRows = await db
    .select()
    .from(schema.budgetServices)
    .where(eq(schema.budgetServices.budgetId, row.id))
    .orderBy(asc(schema.budgetServices.sortOrder));
  // Orçamentos sem a lista (pedido do site ainda sem serviço) usam o resumo do próprio orçamento.
  const services = svcRows.length
    ? svcRows.map((r) => ({ serviceId: r.serviceId, name: r.name, unit: r.unit, unitPriceCents: r.unitPriceCents, quantity: Number(r.quantity), totalCents: r.totalCents }))
    : row.serviceName
      ? [{ serviceId: row.serviceId, name: row.serviceName, unit: row.serviceUnit, unitPriceCents: row.unitPriceCents, quantity: Number(row.quantity), totalCents: row.serviceCents }]
      : [];
  const events = await db
    .select()
    .from(schema.budgetEvents)
    .where(eq(schema.budgetEvents.budgetId, row.id))
    .orderBy(desc(schema.budgetEvents.createdAt));
  const people = await db
    .select({ id: schema.users.id, name: schema.users.name })
    .from(schema.users)
    .where(
      inArray(
        schema.users.id,
        [row.createdById, row.assignedToId, row.approvedById].filter((x): x is string => !!x).concat(["00000000-0000-0000-0000-000000000000"]),
      ),
    );
  const nameOf = (uid: string | null) => people.find((p) => p.id === uid)?.name ?? null;
  const [project] = await db.select({ id: schema.projects.id, trackToken: schema.projects.trackToken, status: schema.projects.status }).from(schema.projects).where(eq(schema.projects.budgetId, row.id));
  return {
    ...row,
    quantity: Number(row.quantity),
    discountPercent: Number(row.discountPercent),
    materialsMarkupPercent: Number(row.materialsMarkupPercent),
    freightKm: row.freightKm == null ? null : Number(row.freightKm),
    client,
    services,
    items: items.map((i) => ({ ...i, quantity: Number(i.quantity) })),
    events,
    createdByName: nameOf(row.createdById),
    assignedToName: nameOf(row.assignedToId),
    approvedByName: nameOf(row.approvedById),
    projectId: project?.id ?? null,
    project: project ?? null,
  };
}
export type BudgetDetails = NonNullable<Awaited<ReturnType<typeof getBudget>>>;

/* ------------------------------------------------------------------ */
/* Estatísticas — mesma função para todos os painéis                   */
/* ------------------------------------------------------------------ */

export async function getStats(ctx: CompanyCtx, days?: number) {
  const scope = await budgetScope(ctx);
  const conds: SQL[] = [scope];
  if (days && days > 0) conds.push(gte(b.createdAt, new Date(Date.now() - days * 86400_000)));
  const rows = await db
    .select({
      status: b.status,
      expired: sql<boolean>`(${b.status} = 'SENT' and ${b.expiresAt} < now())`,
      count: sql<number>`count(*)::int`,
      total: sql<number>`coalesce(sum(${b.totalCents}),0)::bigint`,
    })
    .from(b)
    .where(and(...conds))
    .groupBy(b.status, sql`(${b.status} = 'SENT' and ${b.expiresAt} < now())`);

  const by: Record<string, { count: number; total: number }> = {};
  for (const r of rows) {
    const key = r.expired ? "EXPIRED" : r.status;
    by[key] = { count: Number(r.count), total: Number(r.total) };
  }
  const sum = (keys: string[]) =>
    keys.reduce((acc, k) => ({ count: acc.count + (by[k]?.count ?? 0), total: acc.total + (by[k]?.total ?? 0) }), { count: 0, total: 0 });

  const all = sum(Object.keys(by));
  const open = sum(STATUS_GROUPS.open);
  const sent = sum(["SENT"]);
  const won = sum(["ACCEPTED"]);
  const lost = sum(["DECLINED", "CANCELLED", "EXPIRED"]);
  const decided = won.count + sum(["DECLINED", "EXPIRED"]).count;
  return {
    by,
    all,
    open,
    sent,
    won,
    lost,
    requests: by.REQUEST?.count ?? 0,
    pendingApproval: by.PENDING_APPROVAL?.count ?? 0,
    /** Conversão = aceitos ÷ (aceitos + recusados + vencidos). Enviados ainda em aberto não entram na conta. */
    conversion: decided > 0 ? won.count / decided : null,
    declined: sum(["DECLINED"]),
    /** Recusados pelo cliente ÷ decididos (aceitos + recusados + vencidos). */
    declineRate: decided > 0 ? (by.DECLINED?.count ?? 0) / decided : null,
    avgTicket: won.count > 0 ? Math.round(won.total / won.count) : null,
  };
}

export async function getMonthlySeries(ctx: CompanyCtx, months = 6) {
  const scope = await budgetScope(ctx);
  const rows = await db
    .select({
      month: sql<string>`to_char(date_trunc('month', ${b.createdAt} at time zone 'America/Sao_Paulo'), 'YYYY-MM')`,
      created: sql<number>`count(*)::int`,
      won: sql<number>`count(*) filter (where ${b.status} = 'ACCEPTED')::int`,
      wonTotal: sql<number>`coalesce(sum(${b.totalCents}) filter (where ${b.status} = 'ACCEPTED'),0)::bigint`,
    })
    .from(b)
    .where(and(scope, gte(b.createdAt, sql`date_trunc('month', now()) - make_interval(months => ${months - 1})`)))
    .groupBy(sql`1`)
    .orderBy(sql`1`);
  const out: { month: string; label: string; created: number; won: number; wonTotal: number }[] = [];
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const r = rows.find((x) => x.month === key);
    out.push({
      month: key,
      label: d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""),
      created: Number(r?.created ?? 0),
      won: Number(r?.won ?? 0),
      wonTotal: Number(r?.wonTotal ?? 0),
    });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Criação e edição                                                    */
/* ------------------------------------------------------------------ */

const addressSchema = z
  .object({
    zip: cepOptional,
    street: z.string().trim().max(160).optional(),
    number: z.string().trim().max(20).optional(),
    complement: z.string().trim().max(80).optional(),
    district: z.string().trim().max(80).optional(),
    city: z.string().trim().max(80).optional(),
    state: z.string().trim().max(2).optional(),
  })
  .default({});

export const clientInputSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do cliente").max(120).transform(formatPersonName),
  email: z.union([z.literal(""), z.string().trim().toLowerCase().email("E-mail inválido").max(120)]).default(""),
  phone: phoneOptional,
  document: documentOptional,
});

const dateOrNull = z
  .union([z.literal(""), z.null(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")])
  .optional()
  .transform((v) => v || null);
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Horário inválido");

export const budgetInputSchema = z.object({
  id: z.string().uuid().optional(),
  clientId: z.string().uuid().optional(),
  newClient: clientInputSchema.optional(),
  /** Forma antiga (um serviço só): convertida em `services`. */
  serviceId: z.string().uuid().optional(),
  quantity: z.coerce.number().min(0).max(1_000_000).optional(),
  services: z
    .array(
      z.object({
        serviceId: z.string().uuid({ message: "Escolha o serviço" }),
        quantity: z.coerce.number().min(0).max(1_000_000),
      }),
    )
    .max(20, "No máximo 20 serviços por orçamento.")
    .optional(),
  items: z
    .array(
      z.object({
        materialId: z.string().uuid().nullable().optional(),
        name: z.string().trim().min(1).max(160),
        unitLabel: z.string().trim().max(40).default("un"),
        quantity: z.coerce.number().min(0).max(1_000_000),
        unitPriceCents: z.coerce.number().int().min(0).max(1_000_000_000),
      }),
    )
    .max(200)
    .default([]),
  extraCents: z.coerce.number().int().min(0).max(1_000_000_000).default(0),
  extraLabel: z.string().trim().max(80).default("Custos adicionais"),
  discountPercent: z.coerce.number().min(0).max(100).default(0),
  materialsMode: z.enum(["INCLUDED", "CLIENT"]).default("INCLUDED"),
  materialsShowPrices: z.boolean().optional(),
  /** Sem valor = margem padrão da empresa. */
  materialsMarkupPercent: z.coerce.number().min(0, "Margem inválida").max(500, "Margem máxima: 500%").optional(),
  freightCents: z.coerce.number().int().min(0).max(100_000_000).default(0),
  freightKm: z.coerce.number().min(0).max(5000).nullable().optional(),
  freightOrigin: z.object({ zip: cepOptional, number: z.string().trim().max(20).optional() }).default({}),
  startDate: dateOrNull,
  endDate: dateOrNull,
  workDays: z.array(z.number().int().min(0).max(6)).min(1, "Escolha ao menos um dia de trabalho").max(7).default([1, 2, 3, 4, 5]),
  workStart: hhmm.default("08:00"),
  workEnd: hhmm.default("17:00"),
  siteType: z.string().trim().max(40).default(""),
  siteNotes: z.string().trim().max(600).default(""),
  validityDays: z.coerce.number().int().min(1).max(365).optional(),
  notes: z.string().trim().max(3000).default(""),
  address: addressSchema,
  assignedToId: z.string().uuid().nullable().optional(),
});
export type BudgetInput = z.infer<typeof budgetInputSchema>;

async function nextNumber(tx: Tx, companyId: string) {
  // Trava a linha da empresa para dois orçamentos simultâneos não pegarem o mesmo número.
  await tx.execute(sql`select id from companies where id = ${companyId} for update`);
  const [r] = await tx
    .select({ n: sql<number>`coalesce(max(${b.number}), 0)::int + 1` })
    .from(b)
    .where(eq(b.companyId, companyId));
  return Number(r.n);
}

async function getBusiness(companyId: string, tx: Tx | typeof db = db) {
  const [s] = await tx.select({ business: schema.companySettings.business }).from(schema.companySettings).where(eq(schema.companySettings.companyId, companyId));
  return parseBusiness(s?.business);
}

export async function saveBudget(ctx: CompanyCtx, raw: unknown) {
  await assertCan(ctx, "budgets");
  const input = budgetInputSchema.parse(raw);
  if (input.startDate && input.endDate && input.endDate < input.startDate) throw new ActionError("O término previsto não pode ser antes do início.");
  if (input.workEnd <= input.workStart) throw new ActionError("O horário de término precisa ser depois do início.");

  return db.transaction(async (tx) => {
    let existing: typeof b.$inferSelect | undefined;
    if (input.id) {
      const scope = await budgetScope(ctx);
      [existing] = await tx.select().from(b).where(and(scope, eq(b.id, input.id))).for("update");
      if (!existing) throw new ActionError("Orçamento não encontrado.");
      if (!EDITABLE.includes(existing.status)) throw new ActionError("Este orçamento não pode mais ser editado. Reabra-o ou crie uma nova versão.");
      if (ctx.role === "COLLABORATOR" && existing.status === "PENDING_APPROVAL") {
        throw new ActionError("O orçamento está com o gestor para aprovação.");
      }
    }

    // Serviços: sempre da empresa e preço sempre do catálogo (fonte única de preço).
    const lines = input.services?.length ? input.services : input.serviceId ? [{ serviceId: input.serviceId, quantity: input.quantity ?? 0 }] : [];
    if (!lines.length) throw new ActionError("Escolha o serviço.");
    if (lines.some((l) => !(l.quantity > 0))) throw new ActionError("Informe a quantidade de cada serviço (ex.: metragem).");
    const svcIds = [...new Set(lines.map((l) => l.serviceId))];
    const svcRows = await tx
      .select()
      .from(schema.services)
      .where(and(inArray(schema.services.id, svcIds), eq(schema.services.companyId, ctx.companyId)));
    const previousIds = existing
      ? (await tx.select({ id: schema.budgetServices.serviceId }).from(schema.budgetServices).where(eq(schema.budgetServices.budgetId, existing.id))).map((r) => r.id)
      : [];
    if (existing?.serviceId) previousIds.push(existing.serviceId);
    const chosen = lines.map((l) => {
      const svc = svcRows.find((x) => x.id === l.serviceId);
      if (!svc) throw new ActionError("Serviço inválido.");
      if (!svc.active && !previousIds.includes(svc.id)) throw new ActionError(`O serviço "${svc.name}" está desativado.`);
      return { svc, quantity: round2(l.quantity) };
    });
    const service = chosen[0].svc;

    // Materiais do catálogo: preço vem do banco, não do navegador.
    const matIds = [...new Set(input.items.map((i) => i.materialId).filter((x): x is string => !!x))];
    const mats = matIds.length
      ? await tx
          .select()
          .from(schema.materials)
          .where(and(eq(schema.materials.companyId, ctx.companyId), inArray(schema.materials.id, matIds)))
      : [];
    const items = input.items.map((i) => {
      if (!i.materialId) return { ...i, materialId: null };
      const m = mats.find((x) => x.id === i.materialId);
      if (!m) throw new ActionError("Material inválido no orçamento.");
      return { ...i, name: m.name, unitLabel: m.packageLabel, unitPriceCents: m.priceCents };
    });

    const business = await getBusiness(ctx.companyId, tx);
    if (ctx.role === "COLLABORATOR" && input.discountPercent > business.maxDiscountCollaborator) {
      throw new ActionError(`Desconto máximo permitido para colaboradores: ${business.maxDiscountCollaborator}%.`);
    }
    const markup = input.materialsMarkupPercent ?? (existing ? Number(existing.materialsMarkupPercent) : business.materialsMarkupPercent);
    if (ctx.role === "COLLABORATOR" && input.materialsMode === "INCLUDED" && markup < business.materialsMarkupPercent) {
      throw new ActionError(`A margem sobre materiais não pode ficar abaixo de ${business.materialsMarkupPercent}%.`);
    }

    // Cliente
    let clientId = input.clientId;
    if (clientId) {
      // Escolher um cliente já cadastrado exige acesso aos clientes (manter o do próprio orçamento, não).
      if (clientId !== existing?.clientId) await assertCan(ctx, "clients");
      const [c] = await tx.select({ id: schema.clients.id }).from(schema.clients).where(and(eq(schema.clients.id, clientId), eq(schema.clients.companyId, ctx.companyId)));
      if (!c) throw new ActionError("Cliente inválido.");
    } else if (input.newClient) {
      const [c] = await tx
        .insert(schema.clients)
        .values({ companyId: ctx.companyId, ...input.newClient, address: input.address })
        .returning({ id: schema.clients.id });
      clientId = c.id;
    } else {
      throw new ActionError("Informe o cliente.");
    }

    // Responsável
    let assignedToId = existing?.assignedToId ?? ctx.userId;
    if (input.assignedToId !== undefined && ctx.role !== "COLLABORATOR" && input.assignedToId) {
      const [m] = await tx
        .select({ id: schema.memberships.userId })
        .from(schema.memberships)
        .where(and(eq(schema.memberships.companyId, ctx.companyId), eq(schema.memberships.userId, input.assignedToId), eq(schema.memberships.active, true)));
      if (!m) throw new ActionError("Responsável inválido.");
      assignedToId = m.id;
    }

    const totals = calculateBudget({
      services: chosen.map((c) => ({ unitPriceCents: c.svc.priceCents, quantity: c.quantity })),
      items,
      extraCents: input.extraCents,
      discountPercent: input.discountPercent,
      materialsIncluded: input.materialsMode === "INCLUDED",
      materialsMarkupPercent: markup,
      freightCents: input.freightCents,
    });

    let status: BudgetStatus = existing?.status ?? "DRAFT";
    // Colaborador mexeu em algo já aprovado ou devolvido → volta a ser rascunho.
    if (existing && ctx.role === "COLLABORATOR" && (status === "APPROVED" || status === "REJECTED")) status = "DRAFT";
    if (existing && status === "REQUEST") status = "DRAFT";

    const values = {
      clientId: clientId!,
      serviceId: service.id,
      serviceName: chosen.map((c) => c.svc.name).join(" + "),
      serviceUnit: service.unit,
      unitPriceCents: service.priceCents,
      quantity: String(chosen[0].quantity),
      unknownQuantity: false,
      serviceCents: totals.serviceCents,
      serviceCount: chosen.length,
      materialsCents: totals.materialsCents,
      materialsMode: input.materialsMode,
      // Cliente que compra o material recebe só o material e a quantidade.
      materialsShowPrices: false,
      materialsMarkupPercent: String(input.materialsMode === "INCLUDED" ? round2(markup) : 0),
      freightCents: totals.freightCents,
      freightKm: input.materialsMode === "INCLUDED" && input.freightKm != null ? String(round2(input.freightKm)) : null,
      freightOrigin: input.freightOrigin,
      startDate: input.startDate,
      endDate: input.endDate,
      workDays: [...new Set(input.workDays)].sort(),
      workStart: input.workStart,
      workEnd: input.workEnd,
      siteType: input.siteType,
      siteNotes: input.siteNotes,
      extraCents: totals.extraCents,
      extraLabel: input.extraLabel || "Custos adicionais",
      discountPercent: String(round2(input.discountPercent)),
      discountCents: totals.discountCents,
      totalCents: totals.totalCents,
      validityDays: input.validityDays ?? existing?.validityDays ?? business.validityDays,
      notes: input.notes,
      address: input.address,
      assignedToId,
      status,
      updatedAt: new Date(),
    };

    let budgetId: string;
    if (existing) {
      await tx.update(b).set(values).where(eq(b.id, existing.id));
      budgetId = existing.id;
      await tx.delete(schema.budgetItems).where(eq(schema.budgetItems.budgetId, budgetId));
      await tx.delete(schema.budgetServices).where(eq(schema.budgetServices.budgetId, budgetId));
    } else {
      const number = await nextNumber(tx, ctx.companyId);
      const [row] = await tx
        .insert(b)
        .values({ ...values, companyId: ctx.companyId, number, createdById: ctx.userId, source: "internal" })
        .returning({ id: b.id });
      budgetId = row.id;
    }

    await tx.insert(schema.budgetServices).values(
      chosen.map((c, idx) => ({
        companyId: ctx.companyId,
        budgetId,
        serviceId: c.svc.id,
        name: c.svc.name,
        unit: c.svc.unit,
        unitPriceCents: c.svc.priceCents,
        quantity: String(c.quantity),
        totalCents: totals.services[idx].totalCents,
        sortOrder: idx,
      })),
    );
    if (totals.items.length) {
      await tx.insert(schema.budgetItems).values(
        totals.items.map((i, idx) => ({
          companyId: ctx.companyId,
          budgetId,
          materialId: i.materialId ?? null,
          name: i.name,
          unitLabel: i.unitLabel,
          quantity: String(i.quantity),
          unitPriceCents: i.unitPriceCents,
          costCents: i.costCents,
          totalCents: i.totalCents,
          sortOrder: idx,
        })),
      );
    }
    await event(tx, ctx, budgetId, existing ? "updated" : "created");
    return { id: budgetId };
  });
}

async function event(tx: Tx, ctx: { companyId: string; userId?: string | null; user?: { name: string } }, budgetId: string, type: string, note = "", actorName?: string) {
  await tx.insert(schema.budgetEvents).values({
    companyId: ctx.companyId,
    budgetId,
    type,
    userId: ctx.userId ?? null,
    actorName: actorName ?? ctx.user?.name ?? "",
    note,
  });
}

/* ------------------------------------------------------------------ */
/* Fluxo de status                                                     */
/* ------------------------------------------------------------------ */

async function lockVisible(tx: Tx, ctx: CompanyCtx, id: string) {
  if (!z.string().uuid().safeParse(id).success) throw new ActionError("Orçamento não encontrado.");
  const scope = await budgetScope(ctx);
  const [row] = await tx.select().from(b).where(and(scope, eq(b.id, id))).for("update");
  if (!row) throw new ActionError("Orçamento não encontrado.");
  return row;
}

function assertReady(row: typeof b.$inferSelect) {
  if (!row.serviceId || Number(row.quantity) <= 0 || row.unknownQuantity) {
    throw new ActionError("Informe o serviço e a quantidade antes de continuar.");
  }
}

export async function submitForApproval(ctx: CompanyCtx, id: string) {
  return db.transaction(async (tx) => {
    const row = await lockVisible(tx, ctx, id);
    if (!["DRAFT", "REJECTED"].includes(row.status)) throw new ActionError("Só rascunhos podem ir para aprovação.");
    assertReady(row);
    if (!row.startDate || !row.endDate) throw new ActionError("Combine o início e o término previstos da obra antes de mandar para aprovação (Editar → Prazo e local).");
    await tx.update(b).set({ status: "PENDING_APPROVAL", reviewNote: "", updatedAt: new Date() }).where(eq(b.id, id));
    await event(tx, ctx, id, "submitted");
  });
}

export async function approveBudget(ctx: CompanyCtx, id: string) {
  if (!canApprove(ctx)) throw new ActionError("Somente gestores aprovam orçamentos.");
  return db.transaction(async (tx) => {
    const row = await lockVisible(tx, ctx, id);
    if (row.status !== "PENDING_APPROVAL") throw new ActionError("Este orçamento não está aguardando aprovação.");
    await tx.update(b).set({ status: "APPROVED", approvedById: ctx.userId, approvedAt: new Date(), updatedAt: new Date() }).where(eq(b.id, id));
    await event(tx, ctx, id, "approved");
  });
}

export async function rejectBudget(ctx: CompanyCtx, id: string, note: string) {
  if (!canApprove(ctx)) throw new ActionError("Somente gestores podem devolver orçamentos.");
  const clean = z.string().trim().min(3, "Explique o que precisa ser ajustado.").max(1000).parse(note);
  return db.transaction(async (tx) => {
    const row = await lockVisible(tx, ctx, id);
    if (row.status !== "PENDING_APPROVAL") throw new ActionError("Este orçamento não está aguardando aprovação.");
    await tx.update(b).set({ status: "REJECTED", reviewNote: clean, updatedAt: new Date() }).where(eq(b.id, id));
    await event(tx, ctx, id, "rejected", clean);
  });
}

async function serviceLinesOf(tx: Tx, budgetId: string) {
  return tx
    .select({ n: schema.budgetServices.name, q: schema.budgetServices.quantity, p: schema.budgetServices.unitPriceCents })
    .from(schema.budgetServices)
    .where(eq(schema.budgetServices.budgetId, budgetId))
    .orderBy(asc(schema.budgetServices.sortOrder));
}

/** Conteúdo que o cliente vai assinar — o hash prova que a proposta não mudou depois do envio. */
async function contentFingerprint(tx: Tx, row: typeof b.$inferSelect) {
  const items = await tx
    .select({ n: schema.budgetItems.name, q: schema.budgetItems.quantity, p: schema.budgetItems.unitPriceCents })
    .from(schema.budgetItems)
    .where(eq(schema.budgetItems.budgetId, row.id))
    .orderBy(asc(schema.budgetItems.sortOrder));
  return sha256(
    JSON.stringify({
      n: row.number,
      s: row.serviceName,
      u: row.unitPriceCents,
      q: row.quantity,
      i: items,
      e: row.extraCents,
      d: row.discountPercent,
      t: row.totalCents,
      notes: row.notes,
      ...(row.serviceCount > 1 ? { sv: await serviceLinesOf(tx, row.id) } : {}),
      // Só entra quando diferente do padrão, para não invalidar propostas já enviadas.
      ...(row.materialsMode === "CLIENT" ? { m: "CLIENT", sp: row.materialsShowPrices } : {}),
      ...(row.freightCents > 0 ? { fr: row.freightCents } : {}),
      ...(row.startDate || row.endDate
        ? { sch: [row.startDate, row.endDate, row.workDays, row.workStart, row.workEnd, row.siteType, row.siteNotes] }
        : {}),
    }),
  );
}

/** Envia ao cliente: gera o link de assinatura. O token só é mostrado agora. */
export async function sendBudget(ctx: CompanyCtx, id: string) {
  if (!canApprove(ctx)) throw new ActionError("Somente gestores enviam propostas ao cliente.");
  return db.transaction(async (tx) => {
    const row = await lockVisible(tx, ctx, id);
    if (!["DRAFT", "APPROVED", "PENDING_APPROVAL", "REJECTED", "SENT"].includes(row.status)) {
      throw new ActionError("Este orçamento não pode ser enviado no status atual.");
    }
    assertReady(row);
    if (row.status !== "SENT" && (!row.startDate || !row.endDate)) {
      throw new ActionError("Combine o início e o término previstos da obra antes de enviar (Editar → Prazo e local).");
    }
    const token = randomToken(24);
    const now = new Date();
    const keepDates = row.status === "SENT" && row.sentAt && row.expiresAt && row.expiresAt > now;
    await tx
      .update(b)
      .set({
        status: "SENT",
        approvedById: row.approvedById ?? ctx.userId,
        approvedAt: row.approvedAt ?? now,
        sentById: ctx.userId,
        sentByName: ctx.user.name,
        sentAt: keepDates ? row.sentAt : now,
        expiresAt: keepDates ? row.expiresAt : new Date(now.getTime() + row.validityDays * 86400_000),
        publicTokenHash: sha256(token),
        contentHash: await contentFingerprint(tx, row),
        updatedAt: now,
      })
      .where(eq(b.id, id));
    await event(tx, ctx, id, row.status === "SENT" ? "link_regenerated" : "sent");
    return { token };
  });
}

/** Volta para rascunho (invalida o link do cliente). */
export async function reopenBudget(ctx: CompanyCtx, id: string) {
  if (!canApprove(ctx)) throw new ActionError("Somente gestores podem reabrir propostas.");
  return db.transaction(async (tx) => {
    const row = await lockVisible(tx, ctx, id);
    if (!["SENT", "DECLINED", "CANCELLED", "APPROVED"].includes(row.status)) throw new ActionError("Não é possível reabrir este orçamento.");
    await tx
      .update(b)
      .set({ status: "DRAFT", publicTokenHash: null, sentAt: null, expiresAt: null, contentHash: null, declineReason: null, updatedAt: new Date() })
      .where(eq(b.id, id));
    await event(tx, ctx, id, "reopened");
  });
}

export async function cancelBudget(ctx: CompanyCtx, id: string) {
  return db.transaction(async (tx) => {
    const row = await lockVisible(tx, ctx, id);
    if (row.status === "ACCEPTED") throw new ActionError("Proposta já aceita pelo cliente não pode ser cancelada aqui.");
    if (ctx.role === "COLLABORATOR" && !["DRAFT", "REQUEST", "REJECTED"].includes(row.status)) {
      throw new ActionError("Peça ao gestor para cancelar este orçamento.");
    }
    await tx.update(b).set({ status: "CANCELLED", publicTokenHash: null, updatedAt: new Date() }).where(eq(b.id, id));
    await event(tx, ctx, id, "cancelled");
  });
}

/**
 * Exclui o orçamento de vez (só o administrador), junto com a obra criada a partir dele
 * (etapas e fotos). Fica registrado no histórico de exclusões, com os dados principais.
 */
export async function deleteBudget(ctx: CompanyCtx, id: string) {
  if (ctx.role !== "OWNER") throw new ActionError("Somente o administrador exclui orçamentos.");
  const info = await db.transaction(async (tx) => {
    const row = await lockVisible(tx, ctx, id);
    const [client] = await tx.select({ name: schema.clients.name }).from(schema.clients).where(eq(schema.clients.id, row.clientId));
    const [proj] = await tx
      .select({
        id: schema.projects.id,
        name: schema.projects.name,
        status: schema.projects.status,
        photos: sql<number>`(select count(*) from project_photos f where f.project_id = "projects"."id")::int`,
      })
      .from(schema.projects)
      .where(and(eq(schema.projects.budgetId, row.id), eq(schema.projects.companyId, ctx.companyId)));
    if (proj) await tx.delete(schema.projects).where(eq(schema.projects.id, proj.id));
    await tx.delete(b).where(and(eq(b.id, row.id), eq(b.companyId, ctx.companyId)));
    return {
      number: row.number,
      status: row.status,
      client: client?.name ?? "",
      service: row.serviceName,
      totalCents: row.totalCents,
      signedAt: row.clientSignedAt,
      project: proj ? { name: proj.name, status: proj.status, photos: Number(proj.photos) } : null,
    };
  });
  await audit(ctx, "budget.delete", "budget", id, info);
  return info;
}

/** Histórico de exclusões de orçamentos (só o administrador vê). */
export async function listDeletedBudgets(ctx: CompanyCtx) {
  if (ctx.role !== "OWNER") return [];
  const a = schema.auditLogs;
  return db
    .select({ id: a.id, action: a.action, meta: a.meta, createdAt: a.createdAt, ip: a.ip, by: schema.users.name })
    .from(a)
    .leftJoin(schema.users, eq(schema.users.id, a.userId))
    .where(and(eq(a.companyId, ctx.companyId), inArray(a.action, ["budget.delete", "project.delete"])))
    .orderBy(desc(a.createdAt))
    .limit(500);
}

/** Cria uma cópia em rascunho (nova versão). */
export async function duplicateBudget(ctx: CompanyCtx, id: string) {
  return db.transaction(async (tx) => {
    const row = await lockVisible(tx, ctx, id);
    const number = await nextNumber(tx, ctx.companyId);
    const {
      id: _id,
      number: _n,
      createdAt: _c,
      updatedAt: _u,
      ...rest
    } = row;
    const [copy] = await tx
      .insert(b)
      .values({
        ...rest,
        number,
        status: "DRAFT",
        source: "internal",
        createdById: ctx.userId,
        assignedToId: ctx.userId,
        approvedById: null,
        approvedAt: null,
        sentById: null,
        sentByName: null,
        sentAt: null,
        expiresAt: null,
        publicTokenHash: null,
        clientSignatureName: null,
        clientSignatureImage: null,
        clientSignatureDocument: null,
        clientSignedAt: null,
        clientSignatureIp: null,
        clientSignatureUserAgent: null,
        contentHash: null,
        declineReason: null,
        reviewNote: "",
        unknownQuantity: row.unknownQuantity,
        viewedAt: null,
        lastViewedAt: null,
        viewCount: 0,
      })
      .returning({ id: b.id });
    const items = await tx.select().from(schema.budgetItems).where(eq(schema.budgetItems.budgetId, id));
    if (items.length) {
      await tx.insert(schema.budgetItems).values(items.map(({ id: _i, ...it }) => ({ ...it, budgetId: copy.id })));
    }
    const svcs = await tx.select().from(schema.budgetServices).where(eq(schema.budgetServices.budgetId, id));
    if (svcs.length) {
      await tx.insert(schema.budgetServices).values(svcs.map(({ id: _i, ...it }) => ({ ...it, budgetId: copy.id })));
    }
    await event(tx, ctx, copy.id, "created", `Cópia do orçamento nº ${row.number}`);
    return { id: copy.id };
  });
}

/** Gestor atribui um pedido do site (ou orçamento) a alguém da equipe. */
export async function assignBudget(ctx: CompanyCtx, id: string, userId: string) {
  if (!canApprove(ctx)) throw new ActionError("Somente gestores distribuem orçamentos.");
  return db.transaction(async (tx) => {
    const row = await lockVisible(tx, ctx, id);
    const [m] = await tx
      .select({ id: schema.memberships.userId, name: schema.users.name })
      .from(schema.memberships)
      .innerJoin(schema.users, eq(schema.users.id, schema.memberships.userId))
      .where(and(eq(schema.memberships.companyId, ctx.companyId), eq(schema.memberships.userId, userId), eq(schema.memberships.active, true)));
    if (!m) throw new ActionError("Pessoa inválida.");
    await tx.update(b).set({ assignedToId: m.id, updatedAt: new Date() }).where(eq(b.id, row.id));
    await event(tx, ctx, id, "assigned", `Responsável: ${m.name}`);
  });
}

/* ------------------------------------------------------------------ */
/* Lado do cliente (link público)                                      */
/* ------------------------------------------------------------------ */

async function findByToken(tx: Tx | typeof db, token: string) {
  if (!token || token.length < 20 || token.length > 64) return null;
  const [row] = await tx.select().from(b).where(eq(b.publicTokenHash, sha256(token))).limit(1);
  return row ?? null;
}

export async function getPublicBudget(token: string) {
  const row = await findByToken(db, token);
  if (!row) return null;
  const [company] = await db.select().from(schema.companies).where(eq(schema.companies.id, row.companyId));
  if (!company || company.status !== "ACTIVE") return null;
  const details = await loadBudgetDetails(row);
  const [settings] = await db.select().from(schema.companySettings).where(eq(schema.companySettings.companyId, row.companyId));
  return { budget: details, company, settings };
}

const signSchema = z.object({
  name: z.string().trim().min(3, "Digite seu nome completo").max(120).transform(formatPersonName),
  document: documentOptional,
  signature: z
    .string()
    .max(300_000, "Assinatura muito grande")
    .regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/, "Assinatura inválida"),
  agree: z.literal(true, { errorMap: () => ({ message: "É preciso aceitar os termos" }) }),
});

export async function signBudget(token: string, raw: unknown, meta: { ip: string; userAgent: string }) {
  const input = signSchema.parse(raw);
  return db.transaction(async (tx) => {
    const row = await findByToken(tx, token);
    if (!row) throw new ActionError("Link inválido.");
    await tx.execute(sql`select id from budgets where id = ${row.id} for update`);
    if (row.status !== "SENT") throw new ActionError("Esta proposta não está mais disponível para assinatura.");
    if (row.expiresAt && row.expiresAt < new Date()) throw new ActionError("Esta proposta venceu. Peça uma nova à empresa.");
    if (row.contentHash !== (await contentFingerprint(tx, row))) throw new ActionError("A proposta foi alterada. Peça um novo link à empresa.");
    const now = new Date();
    await tx
      .update(b)
      .set({
        status: "ACCEPTED",
        clientSignatureName: input.name,
        clientSignatureDocument: input.document,
        clientSignatureImage: input.signature,
        clientSignedAt: now,
        clientSignatureIp: meta.ip,
        clientSignatureUserAgent: meta.userAgent.slice(0, 300),
        updatedAt: now,
      })
      .where(eq(b.id, row.id));
    await event(tx, { companyId: row.companyId }, row.id, "accepted", "", input.name);
    await createProjectFromBudget(tx, { ...row, status: "ACCEPTED" });
    return { id: row.id, companyId: row.companyId };
  });
}

export async function declineBudget(token: string, reason: string) {
  const clean = z.string().trim().max(1000).parse(reason ?? "");
  return db.transaction(async (tx) => {
    const row = await findByToken(tx, token);
    if (!row || row.status !== "SENT") throw new ActionError("Esta proposta não está mais disponível.");
    await tx.update(b).set({ status: "DECLINED", declineReason: clean, updatedAt: new Date() }).where(eq(b.id, row.id));
    const [client] = await tx.select({ name: schema.clients.name }).from(schema.clients).where(eq(schema.clients.id, row.clientId));
    await event(tx, { companyId: row.companyId }, row.id, "declined", clean, client?.name ?? "Cliente");
    return { id: row.id, companyId: row.companyId };
  });
}

/** Proposta aceita vira obra, com as etapas padrão do serviço. */
export async function createProjectFromBudget(tx: Tx, row: typeof b.$inferSelect) {
  const [exists] = await tx.select({ id: schema.projects.id }).from(schema.projects).where(eq(schema.projects.budgetId, row.id));
  if (exists) return exists.id;
  const [client] = await tx.select({ name: schema.clients.name }).from(schema.clients).where(eq(schema.clients.id, row.clientId));
  const [p] = await tx
    .insert(schema.projects)
    .values({
      companyId: row.companyId,
      budgetId: row.id,
      clientId: row.clientId,
      name: `${row.serviceName} — ${client?.name ?? "Cliente"}`,
      responsibleId: row.assignedToId ?? row.createdById,
      // Prazo e condições combinados na proposta.
      startDate: row.startDate,
      endDate: row.endDate,
      workDays: row.workDays,
      workStart: row.workStart,
      workEnd: row.workEnd,
      siteType: row.siteType,
      siteNotes: row.siteNotes,
      // Link para o cliente acompanhar a obra (/acompanhar/<token>).
      trackToken: randomBytes(18).toString("base64url"),
    })
    .returning({ id: schema.projects.id });
  // Etapas de todos os serviços, na ordem dos serviços; etapas com o mesmo nome (medição, limpeza…) aparecem uma vez só.
  const svcIds = (await tx.select({ id: schema.budgetServices.serviceId }).from(schema.budgetServices).where(eq(schema.budgetServices.budgetId, row.id)).orderBy(asc(schema.budgetServices.sortOrder)))
    .map((r) => r.id)
    .filter((x): x is string => !!x);
  if (!svcIds.length && row.serviceId) svcIds.push(row.serviceId);
  if (svcIds.length) {
    const all = await tx
      .select()
      .from(schema.serviceStages)
      .where(and(inArray(schema.serviceStages.serviceId, svcIds), eq(schema.serviceStages.companyId, row.companyId)))
      .orderBy(asc(schema.serviceStages.sortOrder));
    const seen = new Set<string>();
    const stages = svcIds
      .flatMap((sid) => all.filter((st) => st.serviceId === sid))
      .filter((st) => {
        const k = st.name.trim().toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    if (stages.length) {
      await tx.insert(schema.projectStages).values(
        stages.map((s, i) => ({
          companyId: row.companyId,
          projectId: p.id,
          name: s.name,
          description: s.description,
          sortOrder: i,
          // Etapas como a medição já foram feitas antes de o cliente fechar.
          done: s.doneOnAccept,
          doneAt: s.doneOnAccept ? new Date() : null,
        })),
      );
    }
  }
  return p.id;
}

/* ------------------------------------------------------------------ */
/* Pedido vindo do site público                                        */
/* ------------------------------------------------------------------ */

export const publicRequestSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome").max(120).transform(formatPersonName),
  phone: phoneRequired,
  email: z.union([z.literal(""), z.string().trim().toLowerCase().email("E-mail inválido").max(120)]).default(""),
  serviceId: z.string().uuid().nullable().optional(),
  quantity: z.coerce.number().min(0).max(100000).optional(),
  unknownQuantity: z.boolean().default(false),
  city: z.string().trim().max(80).default(""),
  message: z.string().trim().max(2000).default(""),
});

export async function createPublicRequest(companyId: string, raw: unknown) {
  const input = publicRequestSchema.parse(raw);
  return db.transaction(async (tx) => {
    let service: typeof schema.services.$inferSelect | undefined;
    if (input.serviceId) {
      [service] = await tx
        .select()
        .from(schema.services)
        .where(and(eq(schema.services.id, input.serviceId), eq(schema.services.companyId, companyId), eq(schema.services.active, true)));
    }
    // Reaproveita o cliente se já existir com o mesmo e-mail ou telefone.
    const digits = input.phone.replace(/\D/g, "");
    const [found] = await tx
      .select({ id: schema.clients.id })
      .from(schema.clients)
      .where(
        and(
          eq(schema.clients.companyId, companyId),
          or(
            input.email ? eq(schema.clients.email, input.email) : sql`false`,
            digits.length >= 8 ? sql`regexp_replace(${schema.clients.phone}, '\\D', '', 'g') = ${digits}` : sql`false`,
          ),
        ),
      )
      .limit(1);
    const clientId =
      found?.id ??
      (
        await tx
          .insert(schema.clients)
          .values({ companyId, name: input.name, phone: input.phone, email: input.email, address: { city: input.city } })
          .returning({ id: schema.clients.id })
      )[0].id;

    const quantity = input.unknownQuantity ? 0 : round2(input.quantity ?? 0);
    const totals = calculateBudget({ unitPriceCents: service?.priceCents ?? 0, quantity, items: [], extraCents: 0, discountPercent: 0 });
    const business = await getBusiness(companyId, tx);
    const number = await nextNumber(tx, companyId);
    const [row] = await tx
      .insert(b)
      .values({
        companyId,
        number,
        status: "REQUEST",
        source: "site",
        clientId,
        serviceId: service?.id ?? null,
        serviceName: service?.name ?? "",
        serviceUnit: service?.unit ?? "m2",
        unitPriceCents: service?.priceCents ?? 0,
        quantity: String(quantity),
        unknownQuantity: input.unknownQuantity || !quantity,
        serviceCents: totals.serviceCents,
        totalCents: totals.totalCents,
        validityDays: business.validityDays,
        requestMessage: input.message,
        address: { city: input.city },
      })
      .returning({ id: b.id });
    await event(tx, { companyId }, row.id, "requested", "", input.name);
    return { id: row.id };
  });
}

export async function auditBudget(ctx: CompanyCtx, action: string, id: string) {
  await audit(ctx, action, "budget", id);
}

/** Registra algo no histórico do orçamento (ex.: e-mail enviado ao cliente). */
export async function addBudgetEvent(ctx: CompanyCtx, budgetId: string, type: string, note = "") {
  await db.insert(schema.budgetEvents).values({ companyId: ctx.companyId, budgetId, type, userId: ctx.userId, actorName: ctx.user.name, note });
}

/**
 * Registra que o cliente abriu o link. Visitas seguidas (menos de 30 min) contam uma vez.
 * Quem é da própria empresa (logado) não conta, para "Ver como o cliente" não confundir.
 */
export async function recordProposalView(token: string, viewerCompanyId: string | null) {
  const row = await findByToken(db, token);
  if (!row || row.companyId === viewerCompanyId) return;
  if (!["SENT", "ACCEPTED", "DECLINED"].includes(row.status)) return;
  const fresh = !row.lastViewedAt || Date.now() - row.lastViewedAt.getTime() > 30 * 60_000;
  await db
    .update(b)
    .set({
      viewedAt: row.viewedAt ?? new Date(),
      lastViewedAt: new Date(),
      viewCount: fresh ? sql`${b.viewCount} + 1` : b.viewCount,
    })
    .where(eq(b.id, row.id));
  if (!row.viewedAt) {
    await db.insert(schema.budgetEvents).values({ companyId: row.companyId, budgetId: row.id, type: "viewed", actorName: "Cliente" });
  }
}

/** Propostas enviadas que vencem nos próximos dias (para cobrar o cliente). */
export async function listExpiringSoon(ctx: CompanyCtx, days = 3) {
  const scope = await budgetScope(ctx);
  return db
    .select({
      id: b.id,
      number: b.number,
      totalCents: b.totalCents,
      expiresAt: b.expiresAt,
      viewedAt: b.viewedAt,
      viewCount: b.viewCount,
      sentAt: b.sentAt,
      clientName: schema.clients.name,
      clientPhone: schema.clients.phone,
    })
    .from(b)
    .innerJoin(schema.clients, eq(schema.clients.id, b.clientId))
    .where(and(scope, eq(b.status, "SENT"), sql`${b.expiresAt} >= now()`, sql`${b.expiresAt} < now() + make_interval(days => ${days})`))
    .orderBy(b.expiresAt)
    .limit(10);
}
