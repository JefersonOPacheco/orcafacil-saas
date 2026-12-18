import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { ActionError } from "./auth";
import { planOf, userLimit, type Feature } from "@/lib/plans";

export async function companyPlan(companyId: string) {
  const [c] = await db
    .select({ plan: schema.companies.plan, extraUsers: schema.companies.extraUsers, paidUntil: schema.companies.paidUntil, siteEnabled: schema.companies.siteEnabled })
    .from(schema.companies)
    .where(eq(schema.companies.id, companyId));
  const plan = planOf(c?.plan);
  return { key: c?.plan ?? "PROFISSIONAL", ...plan, extraUsers: c?.extraUsers ?? 0, limit: userLimit(c?.plan ?? "PROFISSIONAL", c?.extraUsers ?? 0), paidUntil: c?.paidUntil ?? null, siteEnabled: c?.siteEnabled ?? true };
}

export async function hasFeature(companyId: string, f: Feature) {
  return (await companyPlan(companyId)).features[f];
}

const UPGRADE: Record<Feature, string> = {
  managers: "O perfil de gestor faz parte do plano Profissional.",
  projects: "Obras, agenda e acompanhamento fazem parte do plano Profissional.",
  performance: "O painel de desempenho faz parte do plano Profissional.",
};

export async function assertFeature(companyId: string, f: Feature) {
  if (!(await hasFeature(companyId, f))) throw new ActionError(UPGRADE[f]);
}

/** Para páginas: recurso fora do plano leva para a página do plano. */
export async function requirePageFeature(companyId: string, f: Feature) {
  if (!(await hasFeature(companyId, f))) redirect(`/app/plano?recurso=${f}`);
}

export async function activeUsers(companyId: string) {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.companyId, companyId), eq(schema.memberships.active, true)));
  return Number(r.n);
}

/** Antes de criar ou reativar alguém: cabe no plano? */
export async function assertUserSlot(companyId: string) {
  const plan = await companyPlan(companyId);
  if (plan.limit === null) return;
  if ((await activeUsers(companyId)) >= plan.limit) {
    throw new ActionError(`Seu plano permite até ${plan.limit} usuários ativos. Desative alguém ou fale com a gente para contratar mais usuários.`);
  }
}
