import { pwaIcon } from "@/server/pwa";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const size = [180, 192, 512].includes(Number(url.searchParams.get("size"))) ? Number(url.searchParams.get("size")) : 192;
  const png = await pwaIcon(size, url.searchParams.get("maskable") === "1");
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=86400" } });
}
