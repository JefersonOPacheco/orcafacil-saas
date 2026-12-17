import { getSession } from "@/server/auth";
import { exportMaterialsCsv } from "@/server/catalog";

export async function GET() {
  const s = await getSession();
  if (!s?.company || s.company.role !== "OWNER") return new Response("Não autorizado", { status: 401 });
  const csv = await exportMaterialsCsv(s.company.companyId);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="materiais-${s.company.companySlug}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
