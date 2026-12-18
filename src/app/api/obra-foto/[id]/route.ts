import { getSession } from "@/server/auth";
import { photoForCompany } from "@/server/tracking";

/** Foto da obra para a equipe (precisa estar logado e poder ver a obra). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSession();
  if (!s?.company) return new Response("Não autorizado", { status: 401 });
  const ctx = { user: s.user, userId: s.user.id, ...s.company };
  const thumb = new URL(req.url).searchParams.get("t") === "thumb";
  const photo = await photoForCompany(ctx, id, thumb);
  if (!photo) return new Response("Não encontrado", { status: 404 });
  return new Response(new Uint8Array(photo.data), {
    headers: {
      "Content-Type": photo.mime,
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
    },
  });
}
