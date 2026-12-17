import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompany } from "@/server/auth";
import { getProject, listMembers } from "@/server/clients-projects";
import { Alert, Badge, Card, PageHeader, formatDate } from "@/components/ui";
import { ActionForm } from "@/components/forms";
import { ProjectEditor } from "@/components/project-editor";
import { toggleStageAction } from "@/actions/projects";
import { formatMoney } from "@/lib/calc";
import { PROJECT_STATUS } from "@/lib/budget-status";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireCompany();
  const { id } = await params;
  const p = await getProject(ctx, id);
  if (!p) notFound();
  const canEdit = ctx.role !== "COLLABORATOR";
  const canToggle = canEdit || p.responsibleId === ctx.userId;
  const members = canEdit ? await listMembers(ctx.companyId) : [];
  const done = p.stages.filter((s) => s.done).length;
  const pct = p.stages.length ? Math.round((done / p.stages.length) * 100) : 0;
  const st = PROJECT_STATUS[p.status];

  return (
    <>
      <PageHeader
        title={p.name}
        back={{ href: "/app/obras", label: "Obras" }}
        subtitle={
          <span className="flex items-center gap-2">
            <Badge tone={st.tone}>{st.label}</Badge> {p.client?.name}
          </span>
        }
        actions={
          p.budget && (
            <Link href={`/app/orcamentos/${p.budget.id}`} className="btn-secondary">
              Proposta nº {p.budget.number} · {formatMoney(p.budget.totalCents)}
            </Link>
          )
        }
      />
      {p.status === "CANCELLED" && (
        <div className="mb-6">
          <Alert tone="error">
            <strong>Obra cancelada</strong>
            {p.cancelledAt ? ` em ${formatDate(p.cancelledAt, true)}` : ""}
            {p.cancelledByName ? ` por ${p.cancelledByName}` : ""}.
            {p.cancelReason && <p className="mt-1 whitespace-pre-line">Justificativa: “{p.cancelReason}”</p>}
          </Alert>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card title={`Andamento — ${pct}%`} className="lg:col-span-2" padded={false}>
          <div className="px-5 pt-4">
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <ol className="divide-y divide-slate-100 p-2">
            {p.stages.map((s, i) => (
              <li key={s.id} className="flex items-start gap-3 px-3 py-3">
                {canToggle ? (
                  <ActionForm action={toggleStageAction}>
                    <input type="hidden" name="projectId" value={p.id} />
                    <input type="hidden" name="stageId" value={s.id} />
                    <input type="hidden" name="done" value={s.done ? "0" : "1"} />
                    <button
                      className={`mt-0.5 grid h-6 w-6 place-items-center rounded-full border-2 text-xs font-bold ${s.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 text-slate-400 hover:border-brand"}`}
                      aria-label={s.done ? "Marcar como pendente" : "Marcar como concluída"}
                    >
                      {s.done ? "✓" : i + 1}
                    </button>
                  </ActionForm>
                ) : (
                  <span className={`mt-0.5 grid h-6 w-6 place-items-center rounded-full border-2 text-xs ${s.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300"}`}>{s.done ? "✓" : i + 1}</span>
                )}
                <div>
                  <div className={`text-sm font-medium ${s.done ? "text-slate-400 line-through" : ""}`}>{s.name}</div>
                  {s.description && <div className="text-xs text-slate-500">{s.description}</div>}
                  {s.doneAt && <div className="text-xs text-emerald-600">Concluída em {formatDate(s.doneAt)}</div>}
                </div>
              </li>
            ))}
            {!p.stages.length && <li className="px-3 py-6 text-center text-sm text-slate-500">Sem etapas cadastradas.</li>}
          </ol>
        </Card>
        <Card title="Detalhes da obra" className="lg:col-span-3">
          {canEdit ? (
            <ProjectEditor
              id={p.id}
              members={members}
              initial={{
                name: p.name,
                status: p.status,
                responsibleId: p.responsibleId,
                startDate: p.startDate,
                endDate: p.endDate,
                notes: p.notes,
                stages: p.stages.map((s) => ({ id: s.id, name: s.name, description: s.description, done: s.done })),
              }}
            />
          ) : (
            <dl className="space-y-2 text-sm">
              <div>Início: {p.startDate ? formatDate(p.startDate + "T12:00:00") : "—"}</div>
              <div>Previsão: {p.endDate ? formatDate(p.endDate + "T12:00:00") : "—"}</div>
              {p.notes && <p className="whitespace-pre-line text-slate-600">{p.notes}</p>}
            </dl>
          )}
        </Card>
      </div>
    </>
  );
}
