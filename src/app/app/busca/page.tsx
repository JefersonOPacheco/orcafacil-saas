import Link from "next/link";
import { requireCompany } from "@/server/auth";
import { listBudgets } from "@/server/budgets";
import { listClients, listProjects } from "@/server/clients-projects";
import { can } from "@/server/permissions";
import { companyPlan } from "@/server/plan";
import { BudgetTable } from "@/components/budget-table";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";
import { PROJECT_STATUS } from "@/lib/budget-status";
import { formatPhone } from "@/lib/br";

export const metadata = { title: "Busca" };

const LIMIT = 8;

/** Campo de busca da própria página (no celular o topo não tem campo). */
function SearchBox({ q, autoFocus }: { q: string; autoFocus?: boolean }) {
  return (
    <form action="/app/busca" role="search" className="mb-6 flex gap-2">
      <input name="q" type="search" defaultValue={q} autoFocus={autoFocus} aria-label="Buscar" placeholder="Nome, telefone, e-mail, nº do orçamento ou obra" className="input flex-1" />
      <button className="btn-primary shrink-0">Buscar</button>
    </form>
  );
}

/** Busca do topo: orçamentos, clientes e obras que a pessoa pode ver. */
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const ctx = await requireCompany();
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const [canBudgets, canClients, plan] = await Promise.all([can(ctx, "budgets"), can(ctx, "clients"), companyPlan(ctx.companyId)]);

  if (q.length < 2 && !/^\d+$/.test(q)) {
    return (
      <>
        <PageHeader title="Busca" />
        <SearchBox q={q} autoFocus />
        <Empty title="Digite pelo menos 2 letras" text="Busque pelo nome, telefone ou e-mail do cliente, pelo número do orçamento ou pelo nome da obra." />
      </>
    );
  }

  const needle = q.toLowerCase();
  const [budgets, clients, projects] = await Promise.all([
    canBudgets ? listBudgets(ctx, { q }).then((r) => r.rows) : Promise.resolve([]),
    canClients ? listClients(ctx, q, LIMIT + 1) : Promise.resolve([]),
    plan.features.projects
      ? listProjects(ctx).then((all) => all.filter((p) => p.name.toLowerCase().includes(needle) || p.clientName.toLowerCase().includes(needle)))
      : Promise.resolve([]),
  ]);
  const total = budgets.length + clients.length + projects.length;

  return (
    <>
      <PageHeader title={`Resultados para “${q}”`} subtitle={total ? undefined : "Nada encontrado."} />
      <SearchBox q={q} />
      {total === 0 && <Empty title="Nada encontrado" text="Confira se o nome está certo ou tente só uma parte dele (ex.: o sobrenome)." />}
      <div className="space-y-6">
        {budgets.length > 0 && (
          <Card
            title={`Orçamentos (${budgets.length > LIMIT ? `${LIMIT}+` : budgets.length})`}
            actions={budgets.length > LIMIT ? <Link href={`/app/orcamentos?q=${encodeURIComponent(q)}&status=all`} className="text-sm font-medium text-brand hover:underline">Ver todos</Link> : undefined}
            padded={false}
          >
            <BudgetTable rows={budgets.slice(0, LIMIT)} />
          </Card>
        )}
        {clients.length > 0 && (
          <Card
            title={`Clientes (${clients.length > LIMIT ? `${LIMIT}+` : clients.length})`}
            actions={clients.length > LIMIT ? <Link href={`/app/clientes?q=${encodeURIComponent(q)}`} className="text-sm font-medium text-brand hover:underline">Ver todos</Link> : undefined}
            padded={false}
          >
            <ul className="divide-y divide-slate-100">
              {clients.slice(0, LIMIT).map((c) => (
                <li key={c.id}>
                  <Link href={`/app/clientes/${c.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-slate-900">{c.name}</span>
                      <span className="block truncate text-xs text-slate-500">{[formatPhone(c.phone), c.email].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span aria-hidden className="text-slate-400">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {projects.length > 0 && (
          <Card title={`Obras (${projects.length > LIMIT ? `${LIMIT}+` : projects.length})`} padded={false}>
            <ul className="divide-y divide-slate-100">
              {projects.slice(0, LIMIT).map((p) => (
                <li key={p.id}>
                  <Link href={`/app/obras/${p.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-slate-900">{p.name}</span>
                      <span className="block truncate text-xs text-slate-500">{p.clientName}</span>
                    </span>
                    <Badge tone={PROJECT_STATUS[p.status].tone}>{PROJECT_STATUS[p.status].label}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
