import Link from "next/link";
import { and, eq, isNull, or } from "drizzle-orm";
import { requireCompany } from "@/server/auth";
import { agendaCapacity, loadAgenda, toIso, type AgendaItem } from "@/server/agenda";
import { db, schema } from "@/db";
import { Card, PageHeader } from "@/components/ui";
import { describeDays } from "@/lib/schedule";

export const metadata = { title: "Agenda" };

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const COLORS = [
  "bg-blue-100 text-blue-900 border-blue-300",
  "bg-emerald-100 text-emerald-900 border-emerald-300",
  "bg-violet-100 text-violet-900 border-violet-300",
  "bg-orange-100 text-orange-900 border-orange-300",
  "bg-cyan-100 text-cyan-900 border-cyan-300",
  "bg-pink-100 text-pink-900 border-pink-300",
  "bg-lime-100 text-lime-900 border-lime-300",
  "bg-amber-100 text-amber-900 border-amber-300",
];
const br = (iso: string) => iso.split("-").reverse().slice(0, 2).join("/");

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const ctx = await requireCompany();
  // Colaborador vê só as obras em que é responsável, sem propostas e sem o limite da equipe.
  const mine = ctx.role === "COLLABORATOR";
  const { mes } = await searchParams;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const ym = /^\d{4}-\d{2}$/.test(mes ?? "") ? mes! : today.slice(0, 7);
  const [y, m] = ym.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const last = new Date(Date.UTC(y, m, 0));
  // Grade começa no domingo antes do dia 1 e termina no sábado depois do último dia.
  const gridStart = new Date(first.getTime() - first.getUTCDay() * 86400_000);
  const gridEnd = new Date(last.getTime() + (6 - last.getUTCDay()) * 86400_000);
  const from = toIso(gridStart);
  const to = toIso(gridEnd);
  const prev = toIso(new Date(Date.UTC(y, m - 2, 1))).slice(0, 7);
  const next = toIso(new Date(Date.UTC(y, m, 1))).slice(0, 7);

  const [{ items, byDay }, cap, undated] = await Promise.all([
    loadAgenda(ctx.companyId, from, to, mine ? { responsibleId: ctx.userId } : {}),
    agendaCapacity(ctx.companyId),
    db
      .select({ id: schema.projects.id, name: schema.projects.name })
      .from(schema.projects)
      .where(
        and(
          eq(schema.projects.companyId, ctx.companyId),
          eq(schema.projects.status, "IN_PROGRESS"),
          or(isNull(schema.projects.startDate), isNull(schema.projects.endDate)),
          mine ? eq(schema.projects.responsibleId, ctx.userId) : undefined,
        ),
      ),
  ]);
  const sorted = [...items].sort((a, b) => a.startDate.localeCompare(b.startDate) || a.kind.localeCompare(b.kind));
  const color = new Map(sorted.map((it, i) => [it.id, COLORS[i % COLORS.length]]));

  const days: string[] = [];
  for (let t = gridStart.getTime(); t <= gridEnd.getTime(); t += 86400_000) days.push(toIso(new Date(t)));
  const load = (d: string) => (mine ? 0 : (byDay.get(d) ?? []).filter((i) => i.kind === "obra" && i.status !== "PAUSED").length);
  const inMonth = (d: string) => d.slice(0, 7) === ym;
  const overDays = days.filter((d) => inMonth(d) && load(d) > cap).length;
  const fullDays = days.filter((d) => inMonth(d) && load(d) === cap).length;

  const chip = (it: AgendaItem) => (
    <Link
      key={it.id}
      href={it.href}
      title={`${it.name} · ${it.clientName} · ${it.workStart}–${it.workEnd}`}
      className={`block truncate rounded border px-1.5 py-0.5 text-[11px] font-medium leading-tight ${color.get(it.id)} ${it.kind === "proposta" ? "border-dashed bg-white/60" : ""}`}
    >
      {it.kind === "proposta" ? "◌ " : it.status === "PAUSED" ? "⏸ " : ""}
      {it.clientName}
    </Link>
  );

  return (
    <>
      <PageHeader
        title={mine ? "Minha agenda" : "Agenda das obras"}
        subtitle={mine ? "As obras em que você é o responsável, nos dias e horários combinados." : `Obras em andamento e propostas com data. Limite da equipe: ${cap} ${cap === 1 ? "obra" : "obras"} por dia.`}
        actions={
          <div className="flex items-center gap-1">
            <Link href={`/app/agenda?mes=${prev}`} className="btn-secondary px-3" aria-label="Mês anterior">
              ‹
            </Link>
            <Link href="/app/agenda" className="btn-secondary">
              Hoje
            </Link>
            <Link href={`/app/agenda?mes=${next}`} className="btn-secondary px-3" aria-label="Próximo mês">
              ›
            </Link>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          {MONTHS[m - 1].charAt(0).toUpperCase() + MONTHS[m - 1].slice(1)} de {y}
        </h2>
        {overDays > 0 && <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">{overDays} dia(s) acima do limite</span>}
        {fullDays > 0 && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">{fullDays} dia(s) no limite</span>}
        {!mine && <span className="text-xs text-slate-500">Tracejado = proposta enviada, ainda não fechada. ⏸ = obra pausada (não conta no limite).</span>}
      </div>

      {/* Grade do mês (tablet e computador) */}
      <div className="card hidden overflow-hidden md:block">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
          {WEEK.map((d) => (
            <div key={d} className="py-2">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d) => {
            const list = byDay.get(d) ?? [];
            const n = load(d);
            const tone = n > cap ? "bg-red-50" : n === cap && n > 0 ? "bg-amber-50" : "";
            return (
              <div key={d} className={`min-h-28 border-b border-r border-slate-100 p-1.5 ${inMonth(d) ? tone : "bg-slate-50/60 text-slate-400"}`}>
                <div className="mb-1 flex items-center justify-between">
                  <span className={`grid h-6 w-6 place-items-center rounded-full text-xs font-semibold ${d === today ? "bg-brand text-brand-contrast" : ""}`}>{Number(d.slice(8))}</span>
                  {n > 0 && inMonth(d) && <span className={`text-[10px] font-semibold ${n > cap ? "text-red-700" : n === cap ? "text-amber-700" : "text-slate-400"}`}>{n}/{cap}</span>}
                </div>
                <div className="space-y-1">
                  {list.slice(0, 3).map((it) => chip(it))}
                  {list.length > 3 && <div className="text-[11px] text-slate-500">+{list.length - 3}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Lista por dia (celular) */}
      <div className="space-y-2 md:hidden">
        {days
          .filter((d) => inMonth(d) && (byDay.get(d)?.length ?? 0) > 0)
          .map((d) => {
            const n = load(d);
            return (
              <div key={d} className={`card p-3 ${n > cap ? "border-red-200 bg-red-50" : n === cap ? "border-amber-200 bg-amber-50" : ""}`}>
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="font-semibold">
                    {WEEK[new Date(d + "T12:00:00Z").getUTCDay()]}, {br(d)}
                  </span>
                  {!mine && (
                    <span className="text-xs text-slate-500">
                      {n}/{cap} obras
                    </span>
                  )}
                </div>
                <div className="space-y-1">{(byDay.get(d) ?? []).map((it) => chip(it))}</div>
              </div>
            );
          })}
        {!days.some((d) => inMonth(d) && byDay.get(d)?.length) && <p className="card p-6 text-center text-sm text-slate-500">Nada agendado neste mês.</p>}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="Neste mês" className="lg:col-span-2" padded={false}>
          <ul className="divide-y divide-slate-100">
            {sorted.map((it) => (
              <li key={it.id} className="flex items-start gap-3 px-5 py-3">
                <span className={`mt-1 h-3 w-3 shrink-0 rounded-full border ${color.get(it.id)} ${it.kind === "proposta" ? "border-dashed" : ""}`} />
                <div className="min-w-0 flex-1 text-sm">
                  <Link href={it.href} className="font-medium text-slate-900 hover:text-brand">
                    {it.name}
                  </Link>
                  {it.kind === "proposta" && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">proposta não fechada</span>}
                  {it.status === "PAUSED" && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800">pausada</span>}
                  <div className="text-slate-500">
                    {it.clientName}
                    {it.city ? ` · ${it.city}` : ""}
                    {it.siteType ? ` · ${it.siteType}` : ""}
                  </div>
                  <div className="text-xs text-slate-500">
                    {br(it.startDate)} a {br(it.endDate)} · {describeDays(it.workDays)} · {it.workStart}–{it.workEnd}
                    {it.responsibleName ? ` · ${it.responsibleName}` : ""}
                  </div>
                </div>
              </li>
            ))}
            {!sorted.length && <li className="px-5 py-6 text-center text-sm text-slate-500">Nenhuma obra ou proposta com data neste mês.</li>}
          </ul>
        </Card>
        <Card title="Obras sem data">
          {undated.length ? (
            <ul className="space-y-2 text-sm">
              {undated.map((o) => (
                <li key={o.id}>
                  <Link href={`/app/obras/${o.id}`} className="text-brand hover:underline">
                    {o.name}
                  </Link>
                </li>
              ))}
              <li className="pt-1 text-xs text-slate-500">Defina início e término para elas aparecerem na agenda.</li>
            </ul>
          ) : (
            <p className="text-sm text-slate-500">Todas as obras em andamento têm data.</p>
          )}
        </Card>
      </div>
    </>
  );
}
