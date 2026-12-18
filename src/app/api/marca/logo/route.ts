import { platformLogo } from "@/server/platform-brand";

export async function GET() {
  const png = await platformLogo();
  if (!png) return new Response("Sem logo", { status: 404 });
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, immutable" } });
}
