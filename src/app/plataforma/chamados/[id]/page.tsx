import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, TICKET_STATUS, getPlatformTicket } from "@/server/support";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { platformReplyAction } from "@/actions/support";
import { TicketThread } from "@/components/ticket-thread";
import { planOf } from "@/lib/plans";

export const metadata = { title: "Chamado" };

export default async function PlatformTicket({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tk = await getPlatformTicket(id);
  if (!tk) notFound();
  const st = TICKET_STATUS[tk.ticket.status];
  return (
    <>
      <PageHeader
        title={`#${tk.ticket.number} · ${tk.ticket.subject}`}
        back={{ href: "/plataforma/chamados", label: "Chamados" }}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={st.tone}>{st.label}</Badge> {CATEGORIES[tk.ticket.category]} ·{" "}
            <Link href={`/plataforma/${tk.ticket.companyId}`} className="underline">
              {tk.companyName}
            </Link>{" "}
            ({planOf(tk.plan).label}) · {tk.author} {tk.authorEmail && `<${tk.authorEmail}>`}
          </span>
        }
      />
      <div className="mx-auto max-w-3xl space-y-6">
        <TicketThread messages={tk.messages} viewer="platform" />
        <Card title="Responder">
          <ActionForm action={platformReplyAction} resetOnSuccess success="Resposta enviada." className="space-y-3">
            <input type="hidden" name="ticketId" value={tk.ticket.id} />
            <textarea name="body" maxLength={5000} className="input min-h-28" placeholder="Escreva a resposta (o cliente recebe aviso por e-mail). Pode deixar vazio para só mudar a situação." />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm">
                Situação
                <select name="status" defaultValue={tk.ticket.status === "ABERTO" ? "EM_ANDAMENTO" : tk.ticket.status} className="input w-auto">
                  {Object.entries(TICKET_STATUS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </label>
              <SubmitButton>Enviar</SubmitButton>
            </div>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
