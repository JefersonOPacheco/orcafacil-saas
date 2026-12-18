import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompany } from "@/server/auth";
import { getProject, listMembers } from "@/server/clients-projects";
import { Alert, Badge, Card, PageHeader, formatDate } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { ProjectEditor } from "@/components/project-editor";
import { PauseProject } from "@/components/pause-project";
import { deleteProjectAction, toggleStageAction } from "@/actions/projects";
import { formatMoney } from "@/lib/calc";
import { PROJECT_STATUS, ROLE_LABEL } from "@/lib/budget-status";
import { describeDays } from "@/lib/schedule";
import { can } from "@/server/permissions";
import { getProjectTracking, MAX_PHOTOS_PER_PROJECT } from "@/server/tracking";
import { ProjectPhotos, TrackLink } from "@/components/project-photos";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireCompany();
  const { id } = await params;
  const p = await getProject(ctx, id);
  if (!p) notFound();
  const canEdit = ctx.role !== "COLLABORATOR";
  // Colaborador responsável só atualiza etapas e fotos se a empresa liberar.
  const canToggle = canEdit || (p.responsibleId === ctx.userId && (await can(ctx, "projectUpdates")));
  const seeValues = await can(ctx, "budgets");
  const members = canEdit ? await listMembers(ctx.companyId) : [];
  const done = p.stages.filter((s) => s.done).length;
  const pct = p.stages.length ? Math.round((done / p.stages.length) * 100) : 0;
  const st = PROJECT_STATUS[p.status];
  const tracking = await getProjectTracking(ctx, p);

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
          <div className="flex flex-wrap items-start justify-end gap-2">
            {canEdit && (p.status === "IN_PROGRESS" || p.status === "PAUSED") && <PauseProject projectId={p.id} paused={p.status === "PAUSED"} />}
            {ctx.role === "OWNER" && (
              <ActionForm
                action={deleteProjectAction}
                confirmText={`Excluir de vez a obra "${p.name}", com etapas e fotos? Fica só o registro em Orçamentos → Excluídos. Isso não pode ser desfeito.`}
              >
                <input type="hidden" name="projectId" value={p.id} />
                <SubmitButton className="btn-ghost text-slate-500 hover:bg-red-50 hover:text-red-700">🗑 Excluir obra</SubmitButton>
              </ActionForm>
            )}
            {p.budget && seeValues && (
              <Link href={`/app/orcamentos/${p.budget.id}`} className="btn-secondary">
                Proposta nº {p.budget.number} · {formatMoney(p.budget.totalCents)}
              </Link>
            )}
          </div>
        }
      />
      {p.status === "PAUSED" && (
        <div className="mb-6">
          <Alert tone="warning">
            <strong>Obra pausada</strong>
            {p.pausedAt ? ` desde ${formatDate(p.pausedAt, true)}` : ""}.
            {p.pauseReason && <p className="mt-1 whitespace-pre-line">Motivo: “{p.pauseReason}”</p>}
            <p className="mt-1 text-xs">Ela não ocupa a agenda enquanto estiver pausada. O cliente vê no link de acompanhamento que a obra está pausada (sem o motivo).</p>
          </Alert>
        </div>
      )}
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
        <div className="space-y-6 lg:col-span-2">
        <Card title={`Andamento — ${pct}%`} padded={false}>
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
          {pct === 100 && p.status === "IN_PROGRESS" && canEdit && (
            <p className="mx-4 mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Todas as etapas foram concluídas. Mude a situação para <strong>Concluída</strong> em “Detalhes da obra”.</p>
          )}
        </Card>
        {canEdit && (
        <Card title="Link de acompanhamento do cliente">
          <TrackLink
            projectId={p.id}
            url={tracking.url}
            state={{ ...tracking.state, closesAt: tracking.state.closesAt?.toISOString() ?? null }}
            days={tracking.days}
            clientPhone={p.client?.phone ?? ""}
            clientName={p.client?.name ?? ""}
            companyName={ctx.companyName}
            canRegenerate={canEdit}
          />
        </Card>
        )}
        </div>
        <div className="space-y-6 lg:col-span-3">
        <Card title="Detalhes da obra">
          {canEdit ? (
            <ProjectEditor
              key={`${p.status}-${p.updatedAt.getTime()}`}
              id={p.id}
              members={members.map((m) => ({ id: m.id, name: `${m.name} — ${ROLE_LABEL[m.role]}` }))}
              initial={{
                name: p.name,
                status: p.status,
                responsibleId: p.responsibleId,
                startDate: p.startDate,
                endDate: p.endDate,
                notes: p.notes,
                workDays: p.workDays,
                workStart: p.workStart,
                workEnd: p.workEnd,
                siteType: p.siteType,
                siteNotes: p.siteNotes,
                stages: p.stages.map((s) => ({ id: s.id, name: s.name, description: s.description, done: s.done })),
              }}
            />
          ) : (
            <dl className="space-y-2 text-sm">
              <div>Início: {p.startDate ? formatDate(p.startDate + "T12:00:00") : "—"}</div>
              <div>Previsão: {p.endDate ? formatDate(p.endDate + "T12:00:00") : "—"}</div>
              <div>Dias: {describeDays(p.workDays)} · {p.workStart} às {p.workEnd}</div>
              {p.siteType && <div>Local: {p.siteType}</div>}
              {p.siteNotes && <p className="whitespace-pre-line text-slate-600">{p.siteNotes}</p>}
              {p.notes && <p className="whitespace-pre-line text-slate-600">{p.notes}</p>}
            </dl>
          )}
        </Card>
        <Card title={`Fotos da obra (${tracking.photos.length})`}>
          <ProjectPhotos
            projectId={p.id}
            stages={p.stages.map((s) => ({ id: s.id, name: s.name, done: s.done }))}
            photos={tracking.photos.map((f) => ({ id: f.id, stageId: f.stageId, caption: f.caption }))}
            canEdit={canToggle && p.status !== "CANCELLED"}
            max={MAX_PHOTOS_PER_PROJECT}
          />
        </Card>
        </div>
      </div>
    </>
  );
}
