import "server-only";
import { and, eq, gte, inArray, isNotNull, lte, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CompanyCtx } from "./auth";
import { parseBusiness } from "@/lib/site-schema";

/**
 * Agenda das obras: quais obras ocupam a equipe em cada dia, respeitando
 * os dias da semana combinados. Propostas enviadas (ainda não fechadas)
 * aparecem como "previstas", para ajudar a escolher datas sem sobrepor.
 */

export type AgendaItem = {
  id: string;
  kind: "obra" | "proposta";
  href: string;
  name: string;
  clientName: string;
  status: string;
  startDate: string;
  endDate: string;
  workDays: number[];
  workStart: string;
  workEnd: string;
  siteType: string;
  responsibleName: string | null;
  city: string;
};

const DAY = 86400_000;
export const toIso = (d: Date) => d.toISOString().slice(0, 10);
export const fromIso = (s: string) => new Date(s + "T00:00:00Z");

/** Dias (yyyy-mm-dd) do item dentro do intervalo, só nos dias da semana de trabalho. */
export function workingDates(item: { startDate: string; endDate: string; workDays: number[] }, from: string, to: string) {
  const out: string[] = [];
  const start = Math.max(fromIso(item.startDate).getTime(), fromIso(from).getTime());
  const end = Math.min(fromIso(item.endDate).getTime(), fromIso(to).getTime());
  const days = item.workDays?.length ? item.workDays : [1, 2, 3, 4, 5];
  for (let t = start; t <= end; t += DAY) {
    const d = new Date(t);
    if (days.includes(d.getUTCDay())) out.push(toIso(d));
  }
  return out;
}

export async function loadAgenda(companyId: string, from: string, to: string, opts: { excludeBudgetId?: string; includeProposals?: boolean; responsibleId?: string } = {}) {
  const p = schema.projects;
  const projects = await db
    .select({
      id: p.id,
      name: p.name,
      status: p.status,
      startDate: p.startDate,
      endDate: p.endDate,
      workDays: p.workDays,
      workStart: p.workStart,
      workEnd: p.workEnd,
      siteType: p.siteType,
      clientName: schema.clients.name,
      responsibleName: schema.users.name,
      budgetId: p.budgetId,
      address: schema.budgets.address,
    })
    .from(p)
    .innerJoin(schema.clients, eq(schema.clients.id, p.clientId))
    .leftJoin(schema.users, eq(schema.users.id, p.responsibleId))
    .leftJoin(schema.budgets, eq(schema.budgets.id, p.budgetId))
    .where(
      and(
        eq(p.companyId, companyId),
        ne(p.status, "CANCELLED"),
        isNotNull(p.startDate),
        isNotNull(p.endDate),
        lte(p.startDate, to),
        gte(p.endDate, from),
        opts.responsibleId ? eq(p.responsibleId, opts.responsibleId) : undefined,
      ),
    );

  const items: AgendaItem[] = projects.map((r) => ({
    id: r.id,
    kind: "obra",
    href: `/app/obras/${r.id}`,
    name: r.name,
    clientName: r.clientName,
    status: r.status,
    startDate: r.startDate!,
    endDate: r.endDate!,
    workDays: r.workDays,
    workStart: r.workStart,
    workEnd: r.workEnd,
    siteType: r.siteType,
    responsibleName: r.responsibleName,
    city: [r.address?.district, r.address?.city].filter(Boolean).join(" · "),
  }));

  if (opts.includeProposals !== false && !opts.responsibleId) {
    const b = schema.budgets;
    const conds = [
      eq(b.companyId, companyId),
      inArray(b.status, ["SENT", "APPROVED", "PENDING_APPROVAL", "DRAFT"]),
      isNotNull(b.startDate),
      isNotNull(b.endDate),
      lte(b.startDate, to),
      gte(b.endDate, from),
    ];
    if (opts.excludeBudgetId) conds.push(ne(b.id, opts.excludeBudgetId));
    const props = await db
      .select({
        id: b.id,
        number: b.number,
        status: b.status,
        serviceName: b.serviceName,
        startDate: b.startDate,
        endDate: b.endDate,
        workDays: b.workDays,
        workStart: b.workStart,
        workEnd: b.workEnd,
        siteType: b.siteType,
        address: b.address,
        expiresAt: b.expiresAt,
        clientName: schema.clients.name,
        responsibleName: schema.users.name,
      })
      .from(b)
      .innerJoin(schema.clients, eq(schema.clients.id, b.clientId))
      .leftJoin(schema.users, eq(schema.users.id, b.assignedToId))
      .where(and(...conds));
    const now = new Date();
    for (const r of props) {
      // Proposta vencida não segura a agenda.
      if (r.status === "SENT" && r.expiresAt && r.expiresAt < now) continue;
      items.push({
        id: r.id,
        kind: "proposta",
        href: `/app/orcamentos/${r.id}`,
        name: `Proposta nº ${r.number} — ${r.serviceName}`,
        clientName: r.clientName,
        status: r.status,
        startDate: r.startDate!,
        endDate: r.endDate!,
        workDays: r.workDays,
        workStart: r.workStart,
        workEnd: r.workEnd,
        siteType: r.siteType,
        responsibleName: r.responsibleName,
        city: [r.address?.district, r.address?.city].filter(Boolean).join(" · "),
      });
    }
  }

  const byDay = new Map<string, AgendaItem[]>();
  for (const it of items) {
    for (const d of workingDates(it, from, to)) {
      if (!byDay.has(d)) byDay.set(d, []);
      byDay.get(d)!.push(it);
    }
  }
  return { items, byDay };
}

export async function agendaCapacity(companyId: string) {
  const [s] = await db.select({ business: schema.companySettings.business }).from(schema.companySettings).where(eq(schema.companySettings.companyId, companyId));
  return parseBusiness(s?.business).maxConcurrentProjects;
}

/** Para o editor: em quais dias do período a equipe já está no limite (contando só obras fechadas). */
export async function checkPeriod(ctx: CompanyCtx, input: { startDate: string; endDate: string; workDays: number[]; budgetId?: string }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(input.endDate) || input.endDate < input.startDate) return null;
  const [cap, { byDay }] = await Promise.all([
    agendaCapacity(ctx.companyId),
    loadAgenda(ctx.companyId, input.startDate, input.endDate, { excludeBudgetId: input.budgetId }),
  ]);
  const mine = workingDates({ startDate: input.startDate, endDate: input.endDate, workDays: input.workDays }, input.startDate, input.endDate);
  let full = 0;
  let busy = 0;
  let proposals = 0;
  for (const d of mine) {
    const list = byDay.get(d) ?? [];
    const obras = list.filter((i) => i.kind === "obra" && i.status !== "PAUSED").length;
    if (obras >= cap) full++;
    else if (obras > 0) busy++;
    if (list.some((i) => i.kind === "proposta")) proposals++;
  }
  return { workingDays: mine.length, full, busy, proposals, capacity: cap };
}


