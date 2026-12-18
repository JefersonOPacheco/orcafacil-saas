import { notFound } from "next/navigation";
import { requireCompany } from "@/server/auth";
import { CATEGORIES, TICKET_STATUS, getCompanyTicket } from "@/server/support";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { closeTicketAction, replyTicketAction } from "@/actions/support";
import { SupportContext } from "@/components/support-context";
import { TicketThread } from "@/components/ticket-thread";

export const metadata = { title: "Chamado" };

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireCompany();
  const { id } = await params;
  const tk = await getCompanyTicket(ctx, id);
  if (!tk) notFound();
  const st = TICKET_STATUS[tk.status];
  return (
    <>
      <PageHeader
        title={`#${tk.number} · ${tk.subject}`}
        back={{ href: "/app/suporte", label: "Suporte" }}
        subtitle={
          <span className="flex items-center gap-2">
            <Badge tone={st.tone}>{st.label}</Badge> {CATEGORIES[tk.category]}
          </span>
        }
        actions={
          tk.status !== "RESOLVIDO" && (
            <ActionForm action={closeTicketAction} confirmText="Marcar este chamado como resolvido?">
              <input type="hidden" name="ticketId" value={tk.id} />
              <SubmitButton className="btn-secondary">✓ Já foi resolvido</SubmitButton>
            </ActionForm>
          )
        }
      />
      <div className="mx-auto max-w-3xl space-y-6">
        <TicketThread messages={tk.messages} viewer="company" />
        <Card title={tk.status === "RESOLVIDO" ? "Escrever de novo (reabre o chamado)" : "Responder"}>
          <ActionForm action={replyTicketAction} resetOnSuccess success="Mensagem enviada." className="space-y-3">
            <SupportContext />
            <input type="hidden" name="ticketId" value={tk.id} />
            <textarea name="body" required maxLength={5000} className="input min-h-24" placeholder="Escreva aqui..." />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input name="image" type="file" accept="image/*" aria-label="Print da tela (opcional)" className="text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm" />
              <SubmitButton>Enviar</SubmitButton>
            </div>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
