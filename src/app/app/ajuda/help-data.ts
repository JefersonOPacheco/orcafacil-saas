import "server-only";
import { requireCompany } from "@/server/auth";
import { companyPlan } from "@/server/plan";
import { visibleHelp } from "@/lib/help";

/** Manuais que a pessoa logada pode ver (conforme o perfil e o plano da empresa). */
export async function helpForMe() {
  const ctx = await requireCompany();
  const plan = await companyPlan(ctx.companyId);
  return visibleHelp(ctx.role, { projects: !!plan.features.projects, performance: !!plan.features.performance, site: !!plan.siteEnabled });
}
