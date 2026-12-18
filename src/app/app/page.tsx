import Link from "next/link";
import { requireCompany, type CompanyCtx } from "@/server/auth";
import { can } from "@/server/permissions";
import { listProjects } from "@/server/clients-projects";
import { PROJECT_STATUS } from "@/lib/budget-status";
import { Badge } from "@/components/ui";
import { getMonthlySeries, getStats, listBudgets, listExpiringSoon } from "@/server/budgets";
import { getOnboarding } from "@/server/onboarding";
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
  if (!(await can(ctx, "budgets"))) return <CollaboratorHome ctx={ctx} />;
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
  const [expiring, steps] = await Promise.all([listExpiringSoon(ctx, 3), ctx.role === "OWNER" ? getOnboarding(ctx.companyId) : Promise.resolve([])]);
  const doneSteps = steps.filter((s) => s.done).length;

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

      {steps.length > 0 && doneSteps < steps.length && (
        <section className="card mb-6 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-brand/10 to-transparent px-5 py-4">
            <div>
              <h2 className="font-semibold text-slate-900">Primeiros passos</h2>
              <p className="text-sm text-slate-600">Deixe tudo pronto para impressionar seus clientes.</p>
            </div>
            <div className="w-40">
              <div className="mb-1 text-right text-xs font-medium text-slate-600">
                {doneSteps} de {steps.length}
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full rounded-full bg-brand" style={{ width: `${Math.round((doneSteps / steps.length) * 100)}%` }} />
              </div>
            </div>
          </div>
          <ul className="grid divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0">
            {steps.map((s) => (
              <li key={s.key}>
                <Link href={s.href} className={`flex items-start gap-3 px-5 py-3 hover:bg-slate-50 ${s.done ? "opacity-60" : ""}`}>
                  <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${s.done ? "bg-emerald-500 text-white" : "border-2 border-slate-300"}`}>{s.done ? "✓" : ""}</span>
                  <span>
                    <span className={`block text-sm font-medium ${s.done ? "line-through" : "text-slate-900"}`}>{s.label}</span>
                    {!s.done && <span className="text-xs text-slate-500">{s.help}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Em elaboração" value={stats.open.count} hint={stats.open.total ? formatMoney(stats.open.total) : "—"} />
        <Stat label="Aguardando cliente" value={stats.sent.count} hint={stats.sent.total ? formatMoney(stats.sent.total) : "—"} tone="amber" />
        <Stat label="Aceitos" value={stats.won.count} hint={formatMoney(stats.won.total)} tone="green" />
        <Link href="/app/orcamentos?status=DECLINED" className="block rounded-xl transition hover:ring-2 hover:ring-red-200">
          <Stat
            label="Recusados"
            value={
              <>
                {stats.declined.count}
                {stats.declineRate !== null && <span className="ml-2 text-base font-semibold text-red-500">{Math.round(stats.declineRate * 100)}%</span>}
              </>
            }
            hint={stats.declined.count ? `${formatMoney(stats.declined.total)} perdidos` : "Nenhuma recusa"}
            tone="red"
          />
        </Link>
        <div className="col-span-2 lg:col-span-1">
        <Stat
          label="Taxa de fechamento"
          value={stats.conversion === null ? "—" : `${Math.round(stats.conversion * 100)}%`}
          hint={stats.avgTicket ? `Ticket médio ${formatMoney(stats.avgTicket)}` : "Aceitos ÷ decididos"}
        />
        </div>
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

      {expiring.length > 0 && (
        <Card title="Propostas vencendo nos próximos 3 dias" className="mt-6" padded={false}>
          <ul className="divide-y divide-slate-100">
            {expiring.map((e) => {
              const digits = e.clientPhone.replace(/\D/g, "");
              const wa =
                digits.length >= 10
                  ? `https://wa.me/${digits.length <= 11 ? "55" + digits : digits}?text=${encodeURIComponent(
                      `Olá, ${e.clientName.split(" ")[0]}! Tudo bem? Passando para saber se ficou alguma dúvida sobre a proposta nº ${e.number} da ${ctx.companyName}. Ela vale até ${e.expiresAt?.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.`,
                    )}`
                  : null;
              return (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <Link href={`/app/orcamentos/${e.id}`} className="min-w-0">
                    <span className="block text-sm font-medium">
                      #{e.number} · {e.clientName}
                    </span>
                    <span className="text-xs text-slate-500">
                      Vence {e.expiresAt?.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit" })} ·{" "}
                      {e.viewedAt ? `cliente abriu ${e.viewCount}x` : "cliente ainda não abriu"}
                    </span>
                  </Link>
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-medium tabular-nums">{formatMoney(e.totalCents)}</span>
                    {wa && (
                      <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-sm bg-[#25D366] text-white hover:bg-[#1ebe57]">
                        Cobrar no WhatsApp
                      </a>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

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


/** Painel do colaborador sem acesso a orçamentos: só as obras dele, sem valores. */
async function CollaboratorHome({ ctx }: { ctx: CompanyCtx }) {
  const [running, paused] = await Promise.all([listProjects(ctx, "IN_PROGRESS"), listProjects(ctx, "PAUSED")]);
  const list = [...running, ...paused];
  return (
    <>
      <PageHeader title={`Olá, ${ctx.user.name.split(" ")[0]}`} subtitle="Suas obras" />
      {list.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((o) => {
            const pct = o.total ? Math.round((o.done / o.total) * 100) : 0;
            const st = PROJECT_STATUS[o.status];
            return (
              <Link key={o.id} href={`/app/obras/${o.id}`} className="card block p-5 transition hover:shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-slate-900">{o.name}</div>
                  <Badge tone={st.tone}>{st.label}</Badge>
                </div>
                <div className="mt-1 text-sm text-slate-500">{o.clientName}</div>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {o.done}/{o.total} etapas{o.startDate ? ` · ${o.startDate.split("-").reverse().join("/")} a ${(o.endDate ?? "").split("-").reverse().join("/")}` : ""}
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="card">
          <Empty title="Nenhuma obra com você agora" text="Quando o gestor colocar você como responsável por uma obra, ela aparece aqui." />
        </div>
      )}
    </>
  );
}
