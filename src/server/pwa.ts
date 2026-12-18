import "server-only";
import sharp from "sharp";
import { getPlatformBrand, platformLogo } from "./platform-brand";

/** O app instalado é o da plataforma (mesmo login para todas as empresas): nome, cor e logo do OrçaFácil. */
export async function pwaBrand() {
  const b = await getPlatformBrand();
  return {
    name: b.name,
    short: b.name.length > 12 ? b.name.slice(0, 12) : b.name,
    color: b.color,
    /** Muda quando o logo muda, para o celular buscar o ícone novo. */
    iconAssetId: b.version,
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
  const logo = await platformLogo();
  if (logo) {
    // Ícone "maskable" precisa de margem (o Android corta em círculo).
    const inner = Math.round(size * (maskable ? 0.62 : 0.8));
    const img = await sharp(logo).resize(inner, inner, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } }).png().toBuffer();
    return sharp({ create: { width: size, height: size, channels: 4, background: "#ffffff" } })
      .composite([{ input: img, gravity: "center" }])
      .png()
      .toBuffer();
  }
  return sharp(defaultIconSvg(size, brand.color)).png().toBuffer();
}
