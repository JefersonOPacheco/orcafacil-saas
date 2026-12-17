import Link from "next/link";
import { requireCompany } from "@/server/auth";
import { getPerformance, type PerfRow } from "@/server/performance";
import { Card, Empty, PageHeader, Stat, cn } from "@/components/ui";
import { formatMoney } from "@/lib/calc";
import { ROLE_LABEL, type Role } from "@/lib/budget-status";

export const metadata = { title: "Desempenho" };

const PERIODS = [
  { v: "30", label: "30 dias" },
  { v: "90", label: "3 meses" },
  { v: "365", label: "12 meses" },
  { v: "0", label: "Tudo" },
];

const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);
const daysTxt = (v: number | null) => (v === null ? "—" : `${String(v).replace(".", ",")} d`);

function monthsSince(start: string | null) {
  if (!start) return null;
  const d = new Date(start + "T12:00:00");
  const now = new Date();
  return Math.max(0, (now.getFullYear() - d.getFullYear()) * 12 + now.getMonth() - d.getMonth());
}

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${max ? Math.round((value / max) * 100) : 0}%` }} />
    </div>
  );
}

type Line = Pick<PerfRow, "created" | "sent" | "won" | "wonTotal" | "lost" | "openTotal" | "conversion" | "avgTicket" | "avgDaysToClose">;

function Metrics({ r, max }: { r: Line; max: number }) {
  return (
    <>
      <td className="text-right tabular-nums">{r.created}</td>
      <td className="text-right tabular-nums">{r.sent}</td>
      <td className="text-right tabular-nums">
        {r.won}
        <span className="text-slate-400"> / {r.lost}</span>
      </td>
      <td className="text-right tabular-nums">{pct(r.conversion)}</td>
      <td className="min-w-[140px] text-right">
        <div className="font-medium tabular-nums">{formatMoney(r.wonTotal)}</div>
        <Bar value={r.wonTotal} max={max} />
      </td>
      <td className="hidden text-right tabular-nums xl:table-cell">{r.avgTicket ? formatMoney(r.avgTicket) : "—"}</td>
      <td className="hidden text-right tabular-nums lg:table-cell">{daysTxt(r.avgDaysToClose)}</td>
      <td className="hidden text-right tabular-nums text-slate-500 xl:table-cell">{formatMoney(r.openTotal)}</td>
    </>
  );
}

function Head({ first }: { first: string }) {
  return (
    <thead>
      <tr>
        <th>{first}</th>
        <th className="text-right">Criados</th>
        <th className="text-right">Enviados</th>
        <th className="text-right" title="Aceitos / recusados ou vencidos">
          Ganhos / perdidos
        </th>
        <th className="text-right">Fechamento</th>
        <th className="text-right">Valor fechado</th>
        <th className="hidden text-right xl:table-cell">Ticket médio</th>
        <th className="hidden text-right lg:table-cell" title="Dias entre criar o orçamento e o cliente assinar">
          Tempo p/ fechar
        </th>
        <th className="hidden text-right xl:table-cell">Em aberto</th>
      </tr>
    </thead>
  );
}

export default async function PerformancePage({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  const ctx = await requireCompany(["OWNER", "MANAGER"]);
  const sp = await searchParams;
  const periodo = PERIODS.some((p) => p.v === sp.periodo) ? sp.periodo! : "90";
  const { people, teams, totals } = await getPerformance(ctx, Number(periodo));
  const sorted = [...people].sort((a, b) => b.wonTotal - a.wonTotal || b.created - a.created);
  const maxPerson = Math.max(0, ...people.map((p) => p.wonTotal));
  const maxTeam = Math.max(0, ...teams.map((t) => t.wonTotal));

  return (
    <>
      <PageHeader
        title="Desempenho"
        subtitle={ctx.role === "OWNER" ? "Resultados por gestor (com a equipe) e por pessoa." : "Seus resultados e os da sua equipe."}
        actions={
          <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm">
            {PERIODS.map((p) => (
              <Link key={p.v} href={`/app/desempenho?periodo=${p.v}`} className={cn("rounded-md px-3 py-1.5", p.v === periodo ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100")}>
                {p.label}
              </Link>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Orçamentos criados" value={totals.created} hint={`${totals.sent} enviados ao cliente`} />
        <Stat label="Valor fechado" value={formatMoney(totals.wonTotal)} hint={`${totals.won} propostas aceitas`} tone="green" />
        <Stat label="Taxa de fechamento" value={pct(totals.conversion)} hint="Aceitos ÷ (aceitos + perdidos)" />
        <Stat label="Tempo médio p/ fechar" value={daysTxt(totals.avgDaysToClose)} hint="Da criação até a assinatura" />
      </div>

      {teams.length > 0 && (
        <Card title="Por gestor (gestor + equipe)" className="mt-6" padded={false}>
          <div className="overflow-x-auto">
            <table className="table-base">
              <Head first="Gestor" />
              <tbody>
                {teams.map((t) => (
                  <tr key={t.userId}>
                    <td>
                      <div className="font-medium">{t.name}</div>
                      <div className="text-xs text-slate-500">
                        {t.employeeCode ? `${t.employeeCode} · ` : ""}
                        {t.teamSize} {t.teamSize === 1 ? "colaborador" : "colaboradores"}
                      </div>
                    </td>
                    <Metrics r={t} max={maxTeam} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card title="Por pessoa" className="mt-6" padded={false}>
        {sorted.length ? (
          <div className="overflow-x-auto">
            <table className="table-base">
              <Head first="Pessoa" />
              <tbody>
                {sorted.map((p) => {
                  const m = monthsSince(p.startDate);
                  return (
                    <tr key={p.userId} className={p.active ? "" : "opacity-50"}>
                      <td>
                        <div className="font-medium">
                          {p.name} {!p.active && <span className="text-xs text-slate-400">(inativo)</span>}
                        </div>
                        <div className="text-xs text-slate-500">
                          {[p.employeeCode, ROLE_LABEL[p.role as Role], p.departmentName, p.managerName ? `gestor: ${p.managerName}` : null, m !== null ? (m < 12 ? `${m} m de casa` : `${Math.floor(m / 12)} a de casa`) : null]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      </td>
                      <Metrics r={p} max={maxPerson} />
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Sem dados no período" />
        )}
      </Card>

      <p className="mt-4 text-xs text-slate-500">
        Cada orçamento conta para o responsável atual (ou quem criou). Orçamentos cancelados não entram. “Perdidos” = recusados pelo cliente ou com validade vencida.
        Preencha a data de admissão na Equipe para ver o tempo de casa de cada pessoa.
      </p>
    </>
  );
}
