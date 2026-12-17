import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSettings, listPortfolio } from "./settings";
import { listServices } from "./catalog";

/** Dados do site público de uma empresa (somente empresas ativas). */
export const getPublicSite = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return null;
  const [company] = await db.select().from(schema.companies).where(eq(schema.companies.slug, slug)).limit(1);
  if (!company || company.status !== "ACTIVE") return null;
  const [settings, services, portfolio] = await Promise.all([
    getSettings(company.id),
    listServices(company.id, { onlyActive: true, onlySite: true }),
    listPortfolio(company.id, true),
  ]);
  return { company, settings, services, portfolio };
});
export type PublicSite = NonNullable<Awaited<ReturnType<typeof getPublicSite>>>;
