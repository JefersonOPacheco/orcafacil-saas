import "server-only";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { ActionError, type CompanyCtx } from "./auth";
import { parseBusiness } from "@/lib/site-schema";

/**
 * Permissões do colaborador, definidas por cada empresa em Configurações.
 * Administrador e gestor podem tudo; o colaborador, por padrão, só acompanha as obras dele.
 */
export type CollabPerm = "budgets" | "clients" | "projectUpdates";

export async function collaboratorPerms(companyId: string) {
  const [s] = await db.select({ business: schema.companySettings.business }).from(schema.companySettings).where(eq(schema.companySettings.companyId, companyId));
  return parseBusiness(s?.business).collaborator;
}

export async function can(ctx: Pick<CompanyCtx, "role" | "companyId">, perm: CollabPerm) {
  if (ctx.role !== "COLLABORATOR") return true;
  return (await collaboratorPerms(ctx.companyId))[perm];
}

const MESSAGES: Record<CollabPerm, string> = {
  budgets: "Na sua empresa, orçamentos são feitos pelo gestor.",
  clients: "Na sua empresa, os clientes ficam com o gestor.",
  projectUpdates: "Na sua empresa, etapas e fotos das obras são atualizadas pelo gestor.",
};

export async function assertCan(ctx: Pick<CompanyCtx, "role" | "companyId">, perm: CollabPerm) {
  if (!(await can(ctx, perm))) throw new ActionError(MESSAGES[perm]);
}

/** Para páginas: sem permissão, volta para o painel. */
export async function requirePageCan(ctx: Pick<CompanyCtx, "role" | "companyId">, perm: CollabPerm) {
  if (!(await can(ctx, perm))) redirect("/app");
}
