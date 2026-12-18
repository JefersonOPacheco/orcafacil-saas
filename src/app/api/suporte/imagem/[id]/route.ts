import { getSession } from "@/server/auth";
import { messageImage } from "@/server/support";

/** Print anexado a um chamado: só a empresa do chamado e o dono da plataforma veem. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSession();
  if (!s) return new Response("Não autorizado", { status: 401 });
  const ctx = s.company ? { user: s.user, userId: s.user.id, ...s.company } : undefined;
  const img = await messageImage(id, { isPlatformAdmin: s.user.isPlatformAdmin, ctx });
  if (!img) return new Response("Não encontrado", { status: 404 });
  return new Response(new Uint8Array(img), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; img-src 'self'" },
  });
}
