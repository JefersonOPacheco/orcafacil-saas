import { getSession } from "@/server/auth";
import { can } from "@/server/permissions";
import { audit } from "@/server/audit";
import { EXPORTS, buildExport, type ExportKind } from "@/server/exports";
import { toCsv, toXlsx } from "@/server/spreadsheet";

export async function GET(req: Request, { params }: { params: Promise<{ tipo: string }> }) {
  const { tipo } = await params;
  const s = await getSession();
  if (!s?.company) return new Response("Não autorizado", { status: 401 });
  if (!(tipo in EXPORTS)) return new Response("Não encontrado", { status: 404 });
  const kind = tipo as ExportKind;
  if (!EXPORTS[kind].roles.includes(s.company.role)) return new Response("Sem permissão", { status: 403 });

  const ctx = { user: s.user, userId: s.user.id, ...s.company };
  if (kind === "orcamentos" && !(await can(ctx, "budgets"))) return new Response("Sem permissão", { status: 403 });
  const { columns, rows } = await buildExport(ctx, kind);
  const formato = new URL(req.url).searchParams.get("formato") === "xlsx" ? "xlsx" : "csv";
  const date = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const filename = `${kind}-${s.company.companySlug}-${date}.${formato}`;
  await audit(ctx, "export", kind, "", { formato, linhas: rows.length });

  const body = formato === "xlsx" ? new Uint8Array(await toXlsx(EXPORTS[kind].title, columns, rows)) : toCsv(columns, rows);
  return new Response(body, {
    headers: {
      "Content-Type": formato === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
