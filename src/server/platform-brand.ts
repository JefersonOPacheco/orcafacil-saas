import "server-only";
import { cache } from "react";
import sharp from "sharp";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getVitrine } from "./vitrine";
import { ActionError } from "./auth";
import { audit } from "./audit";

/** Marca da plataforma (OrçaFácil): nome, cor e logo — login, app instalado e página de vendas. */
export const getPlatformBrand = cache(async () => {
  const v = await getVitrine();
  let version: string | null = null;
  if (process.env.DATABASE_URL) {
    const [row] = await db
      .select({ has: sql<boolean>`${schema.platformSettings.logo} is not null`, at: schema.platformSettings.updatedAt })
      .from(schema.platformSettings)
      .where(eq(schema.platformSettings.id, 1));
    if (row?.has) version = String(new Date(row.at).getTime());
  }
  return {
    name: v.brand.name || "OrçaFácil",
    tagline: v.brand.tagline,
    color: v.brand.color,
    /** URL do logo (com versão, para o navegador não guardar o antigo); null = sem logo. */
    logoUrl: version ? `/api/marca/logo?v=${version}` : null,
    version,
  };
});
export type PlatformBrand = Awaited<ReturnType<typeof getPlatformBrand>>;

export async function platformLogo(): Promise<Buffer | null> {
  if (!process.env.DATABASE_URL) return null;
  const [row] = await db.select({ logo: schema.platformSettings.logo }).from(schema.platformSettings).where(eq(schema.platformSettings.id, 1));
  return row?.logo ?? null;
}

const ALLOWED = ["image/png", "image/jpeg", "image/webp"];

export async function savePlatformLogo(actor: { userId: string }, file: File | null) {
  let png: Buffer | null = null;
  if (file) {
    if (!(file instanceof File) || file.size === 0) throw new ActionError("Escolha uma imagem.");
    if (file.size > 4 * 1024 * 1024) throw new ActionError("Imagem muito grande (máximo 4 MB).");
    if (!ALLOWED.includes(file.type)) throw new ActionError("Use imagens PNG, JPG ou WebP.");
    try {
      png = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 })
        .rotate()
        .resize({ width: 800, height: 400, fit: "inside", withoutEnlargement: true })
        .png()
        .toBuffer();
    } catch {
      throw new ActionError("Arquivo de imagem inválido.");
    }
  }
  await db
    .insert(schema.platformSettings)
    .values({ id: 1, logo: png })
    .onConflictDoUpdate({ target: schema.platformSettings.id, set: { logo: png, updatedAt: new Date() } });
  await audit({ userId: actor.userId }, png ? "platform.logo.update" : "platform.logo.remove");
}
