import type { MetadataRoute } from "next";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";

export const revalidate = 3600;

/** Mapa do site para o Google: a página inicial e o site de cada empresa ativa. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.APP_URL ?? "").replace(/\/$/, "");
  if (!base || !process.env.DATABASE_URL) return [];
  const companies = await db
    .select({ slug: schema.companies.slug, updatedAt: schema.companies.updatedAt })
    .from(schema.companies)
    .where(and(eq(schema.companies.status, "ACTIVE"), eq(schema.companies.siteEnabled, true)));
  return [{ url: base, changeFrequency: "monthly", priority: 0.5 }, ...companies.map((c) => ({ url: `${base}/${c.slug}`, lastModified: c.updatedAt, changeFrequency: "weekly" as const, priority: 0.8 }))];
}
