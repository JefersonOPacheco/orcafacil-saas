import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompany } from "@/server/auth";
import { canApprove, getBudget } from "@/server/budgets";
import { getSettings } from "@/server/settings";
import { listMembers } from "@/server/clients-projects";
import { emailConfigured } from "@/server/email";
import { Alert, Badge, Card, PageHeader, formatDate } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { SendPanel } from "@/components/send-panel";
import { ProposalView } from "@/components/proposal-view";
import { ROLE_LABEL, EDITABLE, STATUS_INFO, effectiveStatus, statusLabel, statusTone } from "@/lib/budget-status";
import { formatPhone } from "@/lib/br";
import { quoteRequestText, whatsappLink } from "@/lib/materials";
import { QuoteRequestButtons } from "@/components/quote-request";
import {
  approveBudgetAction, assignBudgetAction, cancelBudgetAction, duplicateBudgetAction, rejectBudgetAction, reopenBudgetAction,
  sendBudgetAction, submitBudgetAction, deleteBudgetAction,
} from "@/actions/budgets";

const EVENT_LABEL: Record<string, string> = {
  requested: "Pedido feito pelo site",
  created: "Criado",
  updated: "Editado",
  submitted: "Enviado para aprovação",
  approved: "Aprovado internamente",
  rejected: "Devolvido para ajustes",
  sent: "Enviado ao cliente",
  link_regenerated: "Novo link gerado",
  reopened: "Reaberto para edição",
  accepted: "Assinado pelo cliente",
  declined: "Recusado pelo cliente",
  cancelled: "Cancelado",
  assigned: "Responsável alterado",
  emailed: "Proposta enviada por e-mail",
  viewed: "Cliente abriu a proposta",
};

export default async function BudgetPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ enviar?: string }> }) {
  const autoSend = (await searchParams).enviar === "1";
  const ctx = await requireCompany();
  const { id } = await params;
  const b = await getBudget(ctx, id);
  if (!b) notFound();
  const [settings, members] = await Promise.all([getSettings(ctx.companyId), canApprove(ctx) ? listMembers(ctx.companyId) : Promise.resolve([])]);
  const st = effectiveStatus(b);
  const isManager = canApprove(ctx);
  const editable = EDITABLE.includes(b.status) && !(ctx.role === "COLLABORATOR" && b.status === "PENDING_APPROVAL");
  const ready = !!b.serviceId && b.quantity > 0 && !b.unknownQuantity;
  const biz = settings.business;
  const place = [b.address?.district, b.address?.city].filter(Boolean).join(", ");
  const quoteText = b.items.length
    ? quoteRequestText({
        companyName: biz.legalName || ctx.companyName,
        supplierName: biz.supplierName,
        budgetNumber: b.number,
        items: b.items,
        deliveryPlace: b.materialsMode === "INCLUDED" ? place : undefined,
        neededBy: b.startDate ? formatDate(b.startDate + "T12:00:00") : null,
      })
    : "";
  const sendProps = { id: b.id, phone: b.client?.phone ?? "", email: b.client?.email ?? "", clientName: b.client?.name ?? "", companyName: ctx.companyName, emailOn: emailConfigured() };

  return (
    <>
      <PageHeader
        back={{ href: "/app/orcamentos", label: "Orçamentos" }}
        title={`Orçamento nº ${b.number}`}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone(st)}>{statusLabel(st)}</Badge>
            <span>
              {b.client?.name} · criado em {formatDate(b.createdAt)}
              {b.createdByName ? ` por ${b.createdByName}` : b.source === "site" ? " pelo site" : ""}
            </span>
          </span>
        }
        actions={
          <>
            {editable && (
              <Link href={`/app/orcamentos/${b.id}/editar`} className={b.status === "REQUEST" ? "btn-primary" : "btn-secondary"}>
                {b.status === "REQUEST" ? "Montar proposta" : "Editar"}
              </Link>
            )}
            <Link href={`/app/orcamentos/${b.id}/imprimir`} className="btn-secondary">
              Imprimir / PDF
            </Link>
            {b.status !== "REQUEST" && (
              <ActionButton action={duplicateBudgetAction} fields={{ id: b.id }} className="btn-secondary">
                Duplicar
              </ActionButton>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <NextStep>
            {b.status === "REQUEST" && (
              <Alert tone="info">
                <strong>Pedido recebido pelo site.</strong> Monte a proposta com a metragem e os materiais.
                {b.requestMessage && <p className="mt-2 whitespace-pre-line">“{b.requestMessage}”</p>}
              </Alert>
            )}
            {b.status === "REJECTED" && b.reviewNote && (
              <Alert tone="warning">
                <strong>O gestor pediu ajustes:</strong> {b.reviewNote}
              </Alert>
            )}
            {b.status === "PENDING_APPROVAL" && !isManager && <Alert tone="info">Enviado para o gestor. Você será avisado aqui quando ele aprovar ou pedir ajustes.</Alert>}
            {b.status === "APPROVED" && !isManager && <Alert tone="success">Aprovado pelo gestor. Ele vai enviar ao cliente.</Alert>}
            {st === "EXPIRED" && <Alert tone="warning">A validade desta proposta venceu em {formatDate(b.expiresAt)}. Gere um novo link para reenviar ou reabra para ajustar.</Alert>}
            {b.status === "DECLINED" && (
              <Alert tone="error">
                <strong>O cliente recusou a proposta.</strong> {b.declineReason ? `Motivo: “${b.declineReason}”` : "Nenhum motivo informado."}
              </Alert>
            )}
            {b.status === "ACCEPTED" && (
              <Alert tone="success">
                <strong>Proposta aceita!</strong> Assinada por {b.clientSignatureName} em {formatDate(b.clientSignedAt, true)}.
                {b.projectId && (
                  <>
                    {" "}
                    <Link href={`/app/obras/${b.projectId}`} className="font-semibold underline">
                      Acompanhar a obra
                    </Link>
                  </>
                )}
              </Alert>
            )}
          </NextStep>

          <ProposalView budget={b} settings={settings} companyName={ctx.companyName} />
        </div>

        <div className="space-y-6">
          <Card title="Próximo passo">
            <div className="space-y-3">
              <p className="text-sm text-slate-600">{st === "EXPIRED" ? "Proposta vencida." : STATUS_INFO[b.status].help}</p>

              {!ready && editable && <p className="text-sm text-amber-700">Falta informar o serviço e a quantidade.</p>}

              {ctx.role === "COLLABORATOR" && ["DRAFT", "REJECTED"].includes(b.status) && ready && (
                <ActionButton action={submitBudgetAction} fields={{ id: b.id }} className="btn-primary w-full">
                  Enviar para aprovação do gestor
                </ActionButton>
              )}

              {isManager && b.status === "PENDING_APPROVAL" && (
                <>
                  <ActionButton action={approveBudgetAction} fields={{ id: b.id }} className="btn-primary w-full">
                    Aprovar
                  </ActionButton>
                  <ActionForm action={rejectBudgetAction} className="space-y-2">
                    <input type="hidden" name="id" value={b.id} />
                    <textarea name="note" required minLength={3} className="input min-h-20" placeholder="O que precisa ser ajustado?" />
                    <SubmitButton className="btn-secondary w-full">Devolver para ajustes</SubmitButton>
                  </ActionForm>
                </>
              )}

              {isManager && ["DRAFT", "APPROVED", "REJECTED"].includes(b.status) && ready && (
                <SendPanel action={sendBudgetAction} {...sendProps} label="Enviar ao cliente" className="btn-primary w-full" autoStart={autoSend} />
              )}

              {isManager && b.status === "SENT" && (
                <>
                  <div className="text-sm text-slate-600">
                    Enviado em {formatDate(b.sentAt)} · válido até {formatDate(b.expiresAt)}
                  </div>
                  <div className={`rounded-lg px-3 py-2 text-sm ${b.viewedAt ? "bg-emerald-50 text-emerald-800" : "bg-slate-50 text-slate-600"}`}>
                    {b.viewedAt
                      ? `👁 O cliente abriu a proposta ${b.viewCount > 1 ? `${b.viewCount} vezes` : "1 vez"} — última em ${formatDate(b.lastViewedAt, true)}.`
                      : "O cliente ainda não abriu o link."}
                  </div>
                  <SendPanel
                    action={sendBudgetAction}
                    {...sendProps}
                    label={st === "EXPIRED" ? "Renovar validade e gerar link" : "Gerar novo link"}
                    className="btn-primary w-full"
                    confirmText="O link anterior deixará de funcionar. Continuar?"
                  />
                  <ActionButton action={reopenBudgetAction} fields={{ id: b.id }} className="btn-secondary w-full" confirmText="Reabrir cancela o link enviado ao cliente. Continuar?">
                    Reabrir para editar
                  </ActionButton>
                </>
              )}

              {isManager && ["DECLINED", "CANCELLED"].includes(b.status) && (
                <ActionButton action={reopenBudgetAction} fields={{ id: b.id }} className="btn-secondary w-full">
                  Reabrir como rascunho
                </ActionButton>
              )}

              {!["ACCEPTED", "CANCELLED", "DECLINED"].includes(b.status) && (ctx.role !== "COLLABORATOR" || ["DRAFT", "REQUEST", "REJECTED"].includes(b.status)) && (
                <ActionButton action={cancelBudgetAction} fields={{ id: b.id }} className="btn-ghost w-full text-red-600 hover:bg-red-50" confirmText="Cancelar este orçamento?">
                  Cancelar orçamento
                </ActionButton>
              )}
              {ctx.role === "OWNER" && (
                <ActionButton
                  action={deleteBudgetAction}
                  fields={{ id: b.id }}
                  className="btn-ghost w-full text-xs text-slate-500 hover:bg-red-50 hover:text-red-700"
                  pendingText="Excluindo..."
                  confirmText={
                    b.status === "ACCEPTED"
                      ? `Excluir de vez o orçamento nº ${b.number}? Ele foi ASSINADO pelo cliente: a proposta, a assinatura e a obra (com etapas e fotos) serão apagadas. Fica só o registro em "Excluídos". Isso não pode ser desfeito.`
                      : `Excluir de vez o orçamento nº ${b.number}? Fica só o registro em "Excluídos". Isso não pode ser desfeito.`
                  }
                >
                  🗑 Excluir orçamento
                </ActionButton>
              )}
            </div>
          </Card>

          {quoteText && (
            <Card title="Cotação dos materiais">
              <p className="mb-3 text-sm text-slate-600">
                Manda para a loja só a lista de materiais e as quantidades (sem os seus preços), para conferir o valor antes de fechar.
              </p>
              <QuoteRequestButtons text={quoteText} href={whatsappLink(quoteText, biz.supplierWhatsapp)} supplierName={biz.supplierName} />
              {ctx.role === "OWNER" && !biz.supplierWhatsapp && (
                <p className="mt-2 text-xs text-slate-500">
                  Dica: cadastre o WhatsApp da loja em{" "}
                  <Link href="/app/empresa/materiais" className="underline">
                    Configurações › Materiais e frete
                  </Link>{" "}
                  para abrir direto a conversa.
                </p>
              )}
            </Card>
          )}

          {isManager && members.length > 0 && !["ACCEPTED", "CANCELLED"].includes(b.status) && (
            <Card title="Responsável">
              <ActionForm action={assignBudgetAction} className="flex gap-2" success="Responsável alterado.">
                <input type="hidden" name="id" value={b.id} />
                <select name="userId" defaultValue={b.assignedToId ?? ""} className="input" aria-label="Responsável">
                  <option value="" disabled>
                    Escolha…
                  </option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {ROLE_LABEL[m.role]}
                    </option>
                  ))}
                </select>
                <SubmitButton className="btn-secondary">Salvar</SubmitButton>
              </ActionForm>
            </Card>
          )}

          <Card title="Cliente">
            <div className="text-sm">
              <Link href={`/app/clientes/${b.client?.id}`} className="font-medium hover:text-brand">
                {b.client?.name}
              </Link>
              <div className="text-slate-500">{formatPhone(b.client?.phone)}</div>
              <div className="text-slate-500">{b.client?.email}</div>
            </div>
          </Card>

          <Card title="Histórico" padded={false}>
            <ol className="divide-y divide-slate-100">
              {b.events.map((e) => (
                <li key={e.id} className="px-5 py-3 text-sm">
                  <div className="font-medium text-slate-800">{EVENT_LABEL[e.type] ?? e.type}</div>
                  <div className="text-xs text-slate-500">
                    {formatDate(e.createdAt, true)}
                    {e.actorName ? ` · ${e.actorName}` : ""}
                  </div>
                  {e.note && <div className="mt-1 text-xs text-slate-600">{e.note}</div>}
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}

function NextStep({ children }: { children: React.ReactNode }) {
  return <div className="space-y-3 empty:hidden">{children}</div>;
}
