import "server-only";
import sharp from "sharp";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "./auth";
import { getSettings } from "./settings";

/** Empresa do usuário logado (para o app sair com o nome, a cor e o ícone dela). */
export async function pwaBrand() {
  const s = await getSession().catch(() => null);
  if (!s?.company) return { companyId: null as string | null, name: "OrçaFácil", short: "OrçaFácil", color: "#1d4ed8", iconAssetId: null as string | null };
  const settings = await getSettings(s.company.companyId);
  return {
    companyId: s.company.companyId,
    name: s.company.companyName,
    short: s.company.companyName.length > 12 ? s.company.companyName.split(" ")[0].slice(0, 12) : s.company.companyName,
    color: settings.theme.primary,
    iconAssetId: settings.faviconAssetId ?? settings.logoAssetId,
  };
}

/** Desenho padrão (sem texto, para não depender de fontes no servidor): prancheta com check. */
function defaultIconSvg(size: number, color: string) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="${color}"/>
  <rect x="28" y="22" width="44" height="58" rx="6" fill="#ffffff"/>
  <rect x="39" y="16" width="22" height="12" rx="4" fill="#ffffff" stroke="${color}" stroke-width="3"/>
  <path d="M38 52 l8 8 l16 -18" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`);
}

/** Ícone quadrado do app. Usa o ícone/logo da empresa sobre fundo branco; senão, o desenho padrão na cor da marca. */
export async function pwaIcon(size: number, maskable: boolean) {
  const brand = await pwaBrand();
  if (brand.iconAssetId && brand.companyId) {
    const [a] = await db
      .select({ data: schema.assets.data })
      .from(schema.assets)
      .where(and(eq(schema.assets.id, brand.iconAssetId), eq(schema.assets.companyId, brand.companyId)));
    if (a) {
      // Ícone "maskable" precisa de margem (o Android corta em círculo).
      const inner = Math.round(size * (maskable ? 0.62 : 0.8));
      const logo = await sharp(a.data).resize(inner, inner, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } }).png().toBuffer();
      return sharp({ create: { width: size, height: size, channels: 4, background: "#ffffff" } })
        .composite([{ input: logo, gravity: "center" }])
        .png()
        .toBuffer();
    }
  }
  return sharp(defaultIconSvg(size, brand.color)).png().toBuffer();
}
