import Link from "next/link";
import { requireCompany } from "@/server/auth";
import { CATEGORIES, TICKET_STATUS, listCompanyTickets } from "@/server/support";
import { Badge, Card, Empty, PageHeader, formatDate } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { createTicketAction } from "@/actions/support";
import { SupportContext } from "@/components/support-context";

export const metadata = { title: "Suporte" };

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ tipo?: string; assunto?: string }> }) {
  const ctx = await requireCompany();
  const sp = await searchParams;
  const tipo = sp.tipo && sp.tipo in CATEGORIES ? sp.tipo : "ERRO";
  const tickets = await listCompanyTickets(ctx);
  return (
    <>
      <PageHeader title="Suporte" subtitle="Encontrou um problema, tem uma dúvida ou uma ideia? Abra um chamado e a gente responde por aqui e por e-mail." />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="Abrir um chamado" className="lg:col-span-2">
          <ActionForm action={createTicketAction} className="space-y-4">
            <SupportContext />
            <label className="block">
              <span className="label">Sobre o quê?</span>
              <select name="category" className="input" defaultValue={tipo}>
                {Object.entries(CATEGORIES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">Título</span>
              <input name="subject" required maxLength={120} defaultValue={sp.assunto?.slice(0, 120) ?? ""} className="input" placeholder="Ex.: O link da proposta não abre no celular" />
            </label>
            <label className="block">
              <span className="label">O que aconteceu?</span>
              <textarea
                name="body"
                required
                maxLength={5000}
                className="input min-h-32"
                placeholder="Conte o que você fez, o que esperava e o que apareceu. Se tiver número de orçamento ou nome do cliente, ajuda."
              />
            </label>
            <label className="block">
              <span className="label">Print da tela (opcional)</span>
              <input name="image" type="file" accept="image/*" className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium" />
            </label>
            <SubmitButton>Enviar chamado</SubmitButton>
          </ActionForm>
        </Card>
        <Card title="Seus chamados" className="lg:col-span-3" padded={false}>
          {tickets.length ? (
            <ul className="divide-y divide-slate-100">
              {tickets.map((tk) => (
                <li key={tk.id}>
                  <Link href={`/app/suporte/${tk.id}`} className="flex items-start justify-between gap-4 px-5 py-4 hover:bg-slate-50">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-medium text-slate-900">
                        {tk.unread && <span className="h-2 w-2 shrink-0 rounded-full bg-brand" aria-label="Resposta nova" />}
                        <span className="truncate">
                          #{tk.number} · {tk.subject}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {CATEGORIES[tk.category]} · {tk.author ?? "—"} · {formatDate(tk.lastMessageAt, true)}
                      </div>
                    </div>
                    <Badge tone={TICKET_STATUS[tk.status].tone}>{TICKET_STATUS[tk.status].label}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Nenhum chamado ainda" text="Quando você abrir um chamado, ele aparece aqui com as respostas." />
          )}
        </Card>
      </div>
    </>
  );
}
