import { photoForToken } from "@/server/tracking";

/** Foto pelo link do cliente: só enquanto o acompanhamento está aberto. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params;
  const thumb = new URL(req.url).searchParams.get("t") === "thumb";
  const photo = await photoForToken(token, id, thumb);
  if (!photo) return new Response("Não encontrado", { status: 404 });
  return new Response(new Uint8Array(photo.data), {
    headers: {
      "Content-Type": photo.mime,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
    },
  });
}
