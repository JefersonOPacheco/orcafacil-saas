import "server-only";
import { and, eq, gte, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CompanyCtx } from "./auth";
import { listTeam } from "./team";

export type PerfRow = {
  userId: string;
  name: string;
  role: string;
  employeeCode: string | null;
  departmentName: string | null;
  managerUserId: string | null;
  managerName: string | null;
  startDate: string | null;
  active: boolean;
  created: number;
  sent: number;
  won: number;
  wonTotal: number;
  lost: number;
  openTotal: number;
  /** Aceitos ÷ (aceitos + recusados + vencidos). */
  conversion: number | null;
  avgTicket: number | null;
  /** Dias médios entre criar o orçamento e o cliente assinar. */
  avgDaysToClose: number | null;
};

type Agg = Omit<PerfRow, "userId" | "name" | "role" | "employeeCode" | "departmentName" | "managerUserId" | "managerName" | "startDate" | "active" | "conversion" | "avgTicket"> & {
  closeDaysSum: number;
};

const empty = (): Agg => ({ created: 0, sent: 0, won: 0, wonTotal: 0, lost: 0, openTotal: 0, avgDaysToClose: null, closeDaysSum: 0 });

function finish(a: Agg) {
  const decided = a.won + a.lost;
  return {
    ...a,
    conversion: decided ? a.won / decided : null,
    avgTicket: a.won ? Math.round(a.wonTotal / a.won) : null,
    avgDaysToClose: a.won ? Math.round((a.closeDaysSum / a.won) * 10) / 10 : null,
  };
}

/**
 * Desempenho por pessoa (dono do orçamento = responsável atual ou quem criou)
 * e por gestor (o gestor + os colaboradores da equipe dele).
 * Administrador vê todos; gestor vê ele e a equipe; colaborador só a si mesmo.
 */
export async function getPerformance(ctx: CompanyCtx, days?: number) {
  const b = schema.budgets;
  const team = (await listTeam(ctx.companyId)).filter((m) => m.role !== "OWNER" || m.userId === ctx.userId || ctx.role === "OWNER");
  const visible =
    ctx.role === "OWNER"
      ? team
      : ctx.role === "MANAGER"
        ? team.filter((m) => m.userId === ctx.userId || m.managerUserId === ctx.userId)
        : team.filter((m) => m.userId === ctx.userId);

  const conds: SQL[] = [eq(b.companyId, ctx.companyId), sql`${b.status} <> 'CANCELLED'`];
  if (days && days > 0) conds.push(gte(b.createdAt, new Date(Date.now() - days * 86400_000)));
  const ownerExpr = sql<string>`coalesce(${b.assignedToId}, ${b.createdById})`;
  const rows = await db
    .select({
      owner: ownerExpr,
      created: sql<number>`count(*)::int`,
      sent: sql<number>`count(*) filter (where ${b.sentAt} is not null)::int`,
      won: sql<number>`count(*) filter (where ${b.status} = 'ACCEPTED')::int`,
      wonTotal: sql<number>`coalesce(sum(${b.totalCents}) filter (where ${b.status} = 'ACCEPTED'), 0)::bigint`,
      lost: sql<number>`count(*) filter (where ${b.status} = 'DECLINED' or (${b.status} = 'SENT' and ${b.expiresAt} < now()))::int`,
      openTotal: sql<number>`coalesce(sum(${b.totalCents}) filter (where ${b.status} in ('DRAFT','PENDING_APPROVAL','APPROVED','REJECTED') or (${b.status} = 'SENT' and ${b.expiresAt} >= now())), 0)::bigint`,
      closeDaysSum: sql<number>`coalesce(sum(extract(epoch from (${b.clientSignedAt} - ${b.createdAt})) / 86400) filter (where ${b.status} = 'ACCEPTED'), 0)::float`,
    })
    .from(b)
    .where(and(...conds))
    .groupBy(ownerExpr);

  const byUser = new Map<string, Agg>();
  for (const r of rows) {
    if (!r.owner) continue;
    byUser.set(r.owner, {
      created: Number(r.created),
      sent: Number(r.sent),
      won: Number(r.won),
      wonTotal: Number(r.wonTotal),
      lost: Number(r.lost),
      openTotal: Number(r.openTotal),
      closeDaysSum: Number(r.closeDaysSum),
      avgDaysToClose: null,
    });
  }

  const people: PerfRow[] = visible.map((m) => ({
    userId: m.userId,
    name: m.name,
    role: m.role,
    employeeCode: m.employeeCode,
    departmentName: m.departmentName,
    managerUserId: m.managerUserId,
    managerName: m.managerName,
    startDate: m.startDate,
    active: m.active,
    ...finish(byUser.get(m.userId) ?? empty()),
  }));

  // Por gestor: soma do gestor com os colaboradores dele.
  const managers = visible.filter((m) => m.role === "MANAGER");
  const sum = (ids: string[]) =>
    ids.reduce((acc, id) => {
      const a = byUser.get(id);
      if (!a) return acc;
      return {
        created: acc.created + a.created,
        sent: acc.sent + a.sent,
        won: acc.won + a.won,
        wonTotal: acc.wonTotal + a.wonTotal,
        lost: acc.lost + a.lost,
        openTotal: acc.openTotal + a.openTotal,
        closeDaysSum: acc.closeDaysSum + a.closeDaysSum,
        avgDaysToClose: null,
      };
    }, empty());
  const teams = managers.map((mg) => {
    const members = team.filter((t) => t.managerUserId === mg.userId);
    return {
      userId: mg.userId,
      name: mg.name,
      employeeCode: mg.employeeCode,
      teamSize: members.length,
      ...finish(sum([mg.userId, ...members.map((t) => t.userId)])),
    };
  });

  const totals = finish(sum(visible.map((v) => v.userId)));
  return { people, teams, totals };
}
