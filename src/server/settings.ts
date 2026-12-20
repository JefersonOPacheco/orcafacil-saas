import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import sharp from "sharp";
import { z } from "zod";
import { formatDocument, isValidDocument, onlyDigits } from "@/lib/br";
import { db, schema } from "@/db";
import { ActionError, type CompanyCtx } from "./auth";
import { audit } from "./audit";
import { businessSchema, contentSchema, parseBusiness, parseContent, parseTheme, themeSchema } from "@/lib/site-schema";

export async function getSettings(companyId: string) {
  const [s] = await db.select().from(schema.companySettings).where(eq(schema.companySettings.companyId, companyId));
  return {
    theme: parseTheme(s?.theme),
    content: parseContent(s?.content),
    business: parseBusiness(s?.business),
    logoAssetId: s?.logoAssetId ?? null,
    faviconAssetId: s?.faviconAssetId ?? null,
    heroAssetId: s?.heroAssetId ?? null,
    aboutAssetId: s?.aboutAssetId ?? null,
  };
}
export type CompanySettings = Awaited<ReturnType<typeof getSettings>>;

async function upsert(companyId: string, patch: Partial<typeof schema.companySettings.$inferInsert>) {
  await db
    .insert(schema.companySettings)
    .values({ companyId, ...patch })
    .onConflictDoUpdate({ target: schema.companySettings.companyId, set: { ...patch, updatedAt: new Date() } });
}

export async function saveTheme(ctx: CompanyCtx, raw: unknown) {
  const theme = themeSchema.parse(raw);
  await upsert(ctx.companyId, { theme });
  await audit(ctx, "settings.theme", "company", ctx.companyId);
}

export async function saveContent(ctx: CompanyCtx, raw: unknown) {
  const content = contentSchema.parse(raw);
  await upsert(ctx.companyId, { content });
  await audit(ctx, "settings.content", "company", ctx.companyId);
}

export async function saveBusiness(ctx: CompanyCtx, raw: unknown, companyName?: string) {
  const business = businessSchema.parse(raw);
  // Só confere o documento quando ele muda (um CNPJ antigo errado não trava as outras abas).
  const [cur] = await db.select({ business: schema.companySettings.business }).from(schema.companySettings).where(eq(schema.companySettings.companyId, ctx.companyId));
  const changed = onlyDigits(parseBusiness(cur?.business).document) !== onlyDigits(business.document);
  if (changed && !isValidDocument(business.document)) throw new ActionError("CNPJ ou CPF da empresa inválido. Confira os números.");
  business.document = formatDocument(business.document);
  await upsert(ctx.companyId, { business });
  if (companyName !== undefined) {
    const name = z.string().trim().min(2, "Nome da empresa muito curto").max(80).parse(companyName);
    await db.update(schema.companies).set({ name, updatedAt: new Date() }).where(eq(schema.companies.id, ctx.companyId));
  }
  await audit(ctx, "settings.business", "company", ctx.companyId);
}

/* ------------------------------- imagens ------------------------------- */

export type ImageKind = "logo" | "favicon" | "hero" | "about" | "portfolio" | "service";
const LIMITS: Record<ImageKind, { w: number; h: number; fit: "inside" | "cover" }> = {
  logo: { w: 600, h: 240, fit: "inside" },
  favicon: { w: 128, h: 128, fit: "cover" },
  hero: { w: 2000, h: 1300, fit: "inside" },
  about: { w: 1400, h: 1400, fit: "inside" },
  portfolio: { w: 1600, h: 1600, fit: "inside" },
  service: { w: 1200, h: 900, fit: "inside" },
};
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const ALLOWED = ["image/png", "image/jpeg", "image/webp"];

/** Valida, redimensiona e converte para WebP. SVG não é aceito (pode conter scripts). */
export async function storeImage(ctx: CompanyCtx, file: File, kind: ImageKind) {
  if (!(file instanceof File) || file.size === 0) throw new ActionError("Escolha uma imagem.");
  if (file.size > MAX_UPLOAD_BYTES) throw new ActionError("Imagem muito grande (máximo 4 MB).");
  if (!ALLOWED.includes(file.type)) throw new ActionError("Use imagens PNG, JPG ou WebP.");
  const input = Buffer.from(await file.arrayBuffer());
  let meta;
  try {
    meta = await sharp(input).metadata();
  } catch {
    throw new ActionError("Arquivo de imagem inválido.");
  }
  if (!meta.format || !["png", "jpeg", "webp"].includes(meta.format)) throw new ActionError("Use imagens PNG, JPG ou WebP.");
  if ((meta.width ?? 0) * (meta.height ?? 0) > 40_000_000) throw new ActionError("Imagem com resolução grande demais.");
  const lim = LIMITS[kind];
  const pipeline = sharp(input, { limitInputPixels: 40_000_000 }).rotate().resize({ width: lim.w, height: lim.h, fit: lim.fit, withoutEnlargement: true });
  const out = kind === "favicon" ? await pipeline.png().toBuffer({ resolveWithObject: true }) : await pipeline.webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  const [a] = await db
    .insert(schema.assets)
    .values({
      companyId: ctx.companyId,
      mime: kind === "favicon" ? "image/png" : "image/webp",
      data: out.data,
      width: out.info.width,
      height: out.info.height,
      bytes: out.data.length,
    })
    .returning({ id: schema.assets.id });
  return a.id;
}

const SLOT_COLUMN = {
  logo: "logoAssetId",
  favicon: "faviconAssetId",
  hero: "heroAssetId",
  about: "aboutAssetId",
} as const;
export type Slot = keyof typeof SLOT_COLUMN;

export async function setSlotImage(ctx: CompanyCtx, slot: Slot, file: File | null) {
  const current = await getSettings(ctx.companyId);
  const col = SLOT_COLUMN[slot];
  const oldId = current[col];
  const newId = file ? await storeImage(ctx, file, slot) : null;
  await upsert(ctx.companyId, { [col]: newId });
  if (oldId) await db.delete(schema.assets).where(and(eq(schema.assets.id, oldId), eq(schema.assets.companyId, ctx.companyId)));
  await audit(ctx, `settings.image.${slot}`, "company", ctx.companyId);
}

/* ------------------------------ portfólio ------------------------------ */

export async function listPortfolio(companyId: string, onlyActive = false) {
  const conds = [eq(schema.portfolioItems.companyId, companyId)];
  if (onlyActive) conds.push(eq(schema.portfolioItems.active, true));
  return db.select().from(schema.portfolioItems).where(and(...conds)).orderBy(asc(schema.portfolioItems.sortOrder), asc(schema.portfolioItems.createdAt));
}

const portfolioSchema = z.object({
  title: z.string().trim().min(1, "Informe um título").max(80),
  description: z.string().trim().max(240).default(""),
  category: z.string().trim().max(40).default(""),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  active: z.boolean().default(true),
});

export async function addPortfolio(ctx: CompanyCtx, file: File, raw: unknown) {
  const data = portfolioSchema.parse(raw);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.portfolioItems).where(eq(schema.portfolioItems.companyId, ctx.companyId));
  if (Number(n) >= 60) throw new ActionError("Limite de 60 imagens no portfólio.");
  const assetId = await storeImage(ctx, file, "portfolio");
  await db.insert(schema.portfolioItems).values({ ...data, companyId: ctx.companyId, assetId });
  await audit(ctx, "portfolio.add", "portfolio", assetId);
}

export async function updatePortfolio(ctx: CompanyCtx, id: string, raw: unknown) {
  const data = portfolioSchema.parse(raw);
  await db.update(schema.portfolioItems).set(data).where(and(eq(schema.portfolioItems.id, id), eq(schema.portfolioItems.companyId, ctx.companyId)));
}

export async function deletePortfolio(ctx: CompanyCtx, id: string) {
  const [item] = await db
    .delete(schema.portfolioItems)
    .where(and(eq(schema.portfolioItems.id, id), eq(schema.portfolioItems.companyId, ctx.companyId)))
    .returning({ assetId: schema.portfolioItems.assetId });
  if (item) await db.delete(schema.assets).where(and(eq(schema.assets.id, item.assetId), eq(schema.assets.companyId, ctx.companyId)));
  await audit(ctx, "portfolio.delete", "portfolio", id);
}

/** Remove imagens enviadas que não estão em uso (ex.: imagem de serviço trocada). */
export async function cleanupOrphanAssets(companyId: string) {
  const used = await db.execute<{ id: string }>(sql`
    select logo_asset_id as id from company_settings where company_id = ${companyId}
    union select favicon_asset_id from company_settings where company_id = ${companyId}
    union select hero_asset_id from company_settings where company_id = ${companyId}
    union select about_asset_id from company_settings where company_id = ${companyId}
    union select asset_id from portfolio_items where company_id = ${companyId}
    union select image_asset_id from services where company_id = ${companyId}
  `);
  const keep = used.rows.map((r) => r.id).filter(Boolean);
  const all = await db.select({ id: schema.assets.id }).from(schema.assets).where(eq(schema.assets.companyId, companyId));
  const orphans = all.map((a) => a.id).filter((id) => !keep.includes(id));
  if (orphans.length) await db.delete(schema.assets).where(and(eq(schema.assets.companyId, companyId), inArray(schema.assets.id, orphans)));
  return orphans.length;
}

/** Esconde o quadro "Primeiros passos" do painel (só o administrador vê esse quadro). */
export async function hideOnboarding(ctx: CompanyCtx) {
  const [cur] = await db.select({ business: schema.companySettings.business }).from(schema.companySettings).where(eq(schema.companySettings.companyId, ctx.companyId));
  await upsert(ctx.companyId, { business: { ...parseBusiness(cur?.business), onboardingHidden: true } });
}
