import { pwaBrand } from "@/server/pwa";

export async function GET() {
  const b = await pwaBrand();
  const v = b.iconAssetId ?? "padrao";
  const manifest = {
    name: b.name,
    short_name: b.short,
    description: `Orçamentos, propostas e obras — ${b.name}`,
    id: "/app",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f8fafc",
    theme_color: b.color,
    lang: "pt-BR",
    icons: [
      { src: `/api/pwa/icon?size=192&v=${v}`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `/api/pwa/icon?size=512&v=${v}`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `/api/pwa/icon?size=512&maskable=1&v=${v}`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Novo orçamento", url: "/app/orcamentos/novo" },
      { name: "Orçamentos", url: "/app/orcamentos" },
      { name: "Obras", url: "/app/obras" },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json", "Cache-Control": "private, no-cache" },
  });
}
