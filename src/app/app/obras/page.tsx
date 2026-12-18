import Link from "next/link";
import { requireCompany } from "@/server/auth";
import { listProjects } from "@/server/clients-projects";
import { Badge, Card, Empty, PageHeader, cn, formatDate } from "@/components/ui";
import { PROJECT_STATUS } from "@/lib/budget-status";
import { ExportButtons } from "@/components/export-buttons";

export const metadata = { title: "Obras" };

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const ctx = await requireCompany();
  const { status = "IN_PROGRESS" } = await searchParams;
  const rows = await listProjects(ctx, status === "all" ? undefined : status);
  return (
    <>
      <PageHeader title="Obras" subtitle="Cada proposta aceita pelo cliente vira uma obra com etapas." actions={ctx.role !== "COLLABORATOR" ? <ExportButtons kind="obras" /> : undefined} />
      <div className="mb-4 flex flex-wrap gap-2">
        {[["IN_PROGRESS", "Em andamento"], ["PAUSED", "Pausadas"], ["DONE", "Concluídas"], ["CANCELLED", "Canceladas"], ["all", "Todas"]].map(([v, l]) => (
          <Link key={v} href={`/app/obras?status=${v}`} className={cn("rounded-full border px-3 py-1 text-sm", v === status ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600")}>
            {l}
          </Link>
        ))}
      </div>
      {rows.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((p) => {
            const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
            const st = PROJECT_STATUS[p.status];
            return (
              <Link key={p.id} href={`/app/obras/${p.id}`} className="card block p-5 transition hover:border-brand/40 hover:shadow">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold">{p.name}</div>
                  <Badge tone={st.tone}>{st.label}</Badge>
                </div>
                <div className="mt-1 text-sm text-slate-500">{p.clientName}</div>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-2 flex justify-between text-xs text-slate-500">
                  <span>
                    {p.done}/{p.total} etapas
                  </span>
                  <span>{p.responsibleName ?? "Sem responsável"}</span>
                </div>
                {(p.startDate || p.endDate) && (
                  <div className="mt-2 text-xs text-slate-500">
                    {p.startDate ? formatDate(p.startDate + "T12:00:00") : "?"} → {p.endDate ? formatDate(p.endDate + "T12:00:00") : "?"}
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      ) : (
        <Card>
          <Empty title="Nenhuma obra aqui" text="Quando um cliente assinar uma proposta, a obra é criada automaticamente com as etapas do serviço." />
        </Card>
      )}
    </>
  );
}
