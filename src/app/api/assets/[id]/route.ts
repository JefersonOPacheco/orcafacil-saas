import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const [a] = await db
    .select({ mime: schema.assets.mime, data: schema.assets.data })
    .from(schema.assets)
    .innerJoin(schema.companies, eq(schema.companies.id, schema.assets.companyId))
    .where(and(eq(schema.assets.id, id), eq(schema.companies.status, "ACTIVE")))
    .limit(1);
  if (!a) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(a.data), {
    headers: {
      "Content-Type": a.mime,
      // Imagens nunca mudam (trocar a logo gera um novo id), então podem ficar em cache por 1 ano.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
    },
  });
}
