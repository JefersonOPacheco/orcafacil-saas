import Link from "next/link";
import { requireCompany } from "@/server/auth";
import { getStats, listBudgets } from "@/server/budgets";
import { Card, Empty, PageHeader, cn } from "@/components/ui";
import { BudgetTable } from "@/components/budget-table";
import { ExportButtons } from "@/components/export-buttons";

export const metadata = { title: "Orçamentos" };

const FILTERS = [
  { v: "all", label: "Todos" },
  { v: "REQUEST", label: "Pedidos do site" },
  { v: "open", label: "Em elaboração" },
  { v: "PENDING_APPROVAL", label: "Aguardando aprovação" },
  { v: "REJECTED", label: "Devolvidos" },
  { v: "SENT", label: "Enviados" },
  { v: "ACCEPTED", label: "Aceitos" },
  { v: "DECLINED", label: "Recusados" },
  { v: "EXPIRED", label: "Vencidos" },
  { v: "CANCELLED", label: "Cancelados" },
];

export default async function BudgetsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; pagina?: string }> }) {
  const ctx = await requireCompany();
  const sp = await searchParams;
  const status = FILTERS.some((f) => f.v === sp.status) ? sp.status! : "all";
  const q = (sp.q ?? "").slice(0, 80);
  const page = Math.max(1, Number(sp.pagina) || 1);
  const [list, stats] = await Promise.all([listBudgets(ctx, { status, q, page }), getStats(ctx)]);
  const count = (v: string) =>
    v === "all" ? stats.all.count : v === "open" ? stats.open.count : v === "EXPIRED" ? (stats.by.EXPIRED?.count ?? 0) : (stats.by[v]?.count ?? 0);
  const qs = (o: Record<string, string | number>) => {
    const p = new URLSearchParams({ status, ...(q ? { q } : {}), ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)])) });
    return `/app/orcamentos?${p}`;
  };

  return (
    <>
      <PageHeader
        title="Orçamentos"
        actions={
          <>
            <ExportButtons kind="orcamentos" />
            {ctx.role === "OWNER" && (
              <Link href="/app/orcamentos/excluidos" className="btn-ghost text-slate-500">
                Excluídos
              </Link>
            )}
            <Link href="/app/orcamentos/novo" className="btn-primary">
              + Novo orçamento
            </Link>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.filter((f) => f.v === "all" || count(f.v) > 0 || f.v === status).map((f) => (
          <Link
            key={f.v}
            href={qs({ status: f.v, pagina: 1 })}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              f.v === status ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
            )}
          >
            {f.label} <span className="opacity-60">{count(f.v)}</span>
          </Link>
        ))}
      </div>
      <Card padded={false}>
        <form className="flex gap-2 border-b border-slate-100 p-3" action="/app/orcamentos">
          <input type="hidden" name="status" value={status} />
          <input name="q" defaultValue={q} placeholder="Buscar por cliente, telefone, serviço ou número" className="input" />
          <button className="btn-secondary">Buscar</button>
        </form>
        {list.rows.length ? (
          <BudgetTable rows={list.rows} showOwner={ctx.role !== "COLLABORATOR"} />
        ) : (
          <Empty title="Nenhum orçamento encontrado" text={q ? "Tente outra busca." : "Quando houver orçamentos neste filtro, eles aparecem aqui."} />
        )}
        {(page > 1 || list.hasMore) && (
          <div className="flex justify-between p-3 text-sm">
            {page > 1 ? <Link className="btn-secondary btn-sm" href={qs({ pagina: page - 1 })}>← Anteriores</Link> : <span />}
            {list.hasMore && <Link className="btn-secondary btn-sm" href={qs({ pagina: page + 1 })}>Próximos →</Link>}
          </div>
        )}
      </Card>
    </>
  );
}
