import Link from "next/link";
import { requireCompany } from "@/server/auth";
import { getMonthlySeries, getStats, listBudgets } from "@/server/budgets";
import { Alert, Card, Empty, PageHeader, Stat } from "@/components/ui";
import { BudgetTable } from "@/components/budget-table";
import { MonthlyChart } from "@/components/bar-chart";
import { formatMoney } from "@/lib/calc";

const PERIODS = [
  { v: "30", label: "30 dias" },
  { v: "90", label: "3 meses" },
  { v: "365", label: "12 meses" },
  { v: "0", label: "Tudo" },
];

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ periodo?: string; erro?: string }> }) {
  const ctx = await requireCompany();
  const sp = await searchParams;
  const periodo = PERIODS.some((p) => p.v === sp.periodo) ? sp.periodo! : "365";
  const days = Number(periodo);
  const [stats, series, recent, attention] = await Promise.all([
    getStats(ctx, days),
    getMonthlySeries(ctx, 6),
    listBudgets(ctx, { days }),
    ctx.role === "COLLABORATOR" ? listBudgets(ctx, { status: "REJECTED" }) : listBudgets(ctx, { status: "PENDING_APPROVAL" }),
  ]);
  const requests = ctx.role === "COLLABORATOR" ? null : await listBudgets(ctx, { status: "REQUEST" });

  return (
    <>
      <PageHeader
        title={`Olá, ${ctx.user.name.split(" ")[0]}`}
        subtitle={ctx.role === "COLLABORATOR" ? "Seus orçamentos" : ctx.role === "MANAGER" ? "Orçamentos seus e da sua equipe" : "Visão geral da empresa"}
        actions={
          <>
            <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm">
              {PERIODS.map((p) => (
                <Link key={p.v} href={`/app?periodo=${p.v}`} className={`rounded-md px-3 py-1.5 ${p.v === periodo ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
                  {p.label}
                </Link>
              ))}
            </div>
            <Link href="/app/orcamentos/novo" className="btn-primary">
              + Novo orçamento
            </Link>
          </>
        }
      />
      {sp.erro === "sem-permissao" && (
        <div className="mb-4">
          <Alert tone="warning">Você não tem permissão para acessar aquela página.</Alert>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Em elaboração" value={stats.open.count} hint={stats.open.total ? formatMoney(stats.open.total) : "—"} />
        <Stat label="Aguardando cliente" value={stats.sent.count} hint={stats.sent.total ? formatMoney(stats.sent.total) : "—"} tone="amber" />
        <Stat label="Aceitos" value={stats.won.count} hint={formatMoney(stats.won.total)} tone="green" />
        <Stat
          label="Taxa de fechamento"
          value={stats.conversion === null ? "—" : `${Math.round(stats.conversion * 100)}%`}
          hint={stats.avgTicket ? `Ticket médio ${formatMoney(stats.avgTicket)}` : "Aceitos ÷ decididos"}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card title="Últimos 6 meses" className="lg:col-span-3">
          <MonthlyChart data={series} />
        </Card>
        <Card
          title={ctx.role === "COLLABORATOR" ? "Devolvidos para ajuste" : "Precisa da sua atenção"}
          className="lg:col-span-2"
          padded={false}
        >
          <ul className="divide-y divide-slate-100">
            {requests?.rows.slice(0, 5).map((r) => (
              <li key={r.id}>
                <Link href={`/app/orcamentos/${r.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                  <span>
                    <span className="block text-sm font-medium">{r.clientName}</span>
                    <span className="text-xs text-violet-600">Pedido do site{r.serviceName ? ` · ${r.serviceName}` : ""}</span>
                  </span>
                  <span className="text-xs text-slate-400">#{r.number}</span>
                </Link>
              </li>
            ))}
            {attention.rows.slice(0, 5).map((r) => (
              <li key={r.id}>
                <Link href={`/app/orcamentos/${r.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                  <span>
                    <span className="block text-sm font-medium">{r.clientName}</span>
                    <span className="text-xs text-amber-700">
                      {ctx.role === "COLLABORATOR" ? "Ajustar e reenviar" : `Aprovar · ${r.ownerName ?? ""}`}
                    </span>
                  </span>
                  <span className="text-sm font-medium tabular-nums">{formatMoney(r.totalCents)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {!attention.rows.length && !requests?.rows.length && <Empty title="Tudo em dia" text="Nada esperando por você agora." />}
        </Card>
      </div>

      <Card
        title="Orçamentos recentes"
        className="mt-6"
        padded={false}
        actions={
          <Link href="/app/orcamentos" className="text-sm font-medium text-brand hover:underline">
            Ver todos
          </Link>
        }
      >
        {recent.rows.length ? (
          <BudgetTable rows={recent.rows.slice(0, 8)} showOwner={ctx.role !== "COLLABORATOR"} />
        ) : (
          <Empty
            title="Nenhum orçamento no período"
            text="Crie o primeiro orçamento ou escolha um período maior."
            action={
              <Link href="/app/orcamentos/novo" className="btn-primary">
                Criar orçamento
              </Link>
            }
          />
        )}
      </Card>
    </>
  );
}
