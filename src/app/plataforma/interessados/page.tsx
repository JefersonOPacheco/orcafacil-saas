import { listLeads } from "@/server/vitrine";
import { Badge, Card, Empty, PageHeader, formatDate } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { rewardReferralAction, updateLeadAction } from "@/actions/vitrine";
import { waLink } from "@/lib/vitrine-schema";
import { formatPhone } from "@/lib/br";

export const metadata = { title: "Interessados" };

const STATUS = {
  NEW: { label: "Novo", tone: "violet" as const },
  CONTACTED: { label: "Em conversa", tone: "amber" as const },
  CLIENT: { label: "Virou cliente", tone: "green" as const },
  LOST: { label: "Não fechou", tone: "gray" as const },
};

export default async function LeadsPage() {
  const leads = await listLeads();
  const count = (s: string) => leads.filter((l) => l.status === s).length;
  return (
    <>
      <PageHeader title="Interessados" subtitle="Quem pediu para conhecer o sistema pela página de vendas." />
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {Object.entries(STATUS).map(([k, v]) => (
          <Badge key={k} tone={v.tone}>
            {v.label}: {count(k)}
          </Badge>
        ))}
      </div>
      <Card padded={false}>
        {leads.length ? (
          <ul className="divide-y divide-slate-100">
            {leads.map((l) => {
              const wa = waLink(l.phone, `Olá, ${l.name.split(" ")[0]}! Aqui é do OrçaFácil, vi que você quer conhecer o sistema. Podemos conversar?`);
              const st = STATUS[l.status as keyof typeof STATUS] ?? STATUS.NEW;
              return (
                <li key={l.id}>
                  <details className="group">
                    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 font-medium">
                          {l.name} {l.company && <span className="text-slate-500">· {l.company}</span>}
                          {l.referrerName && <Badge tone="amber">🎁 Indicado por {l.referrerName}</Badge>}
                        </div>
                        <div className="text-xs text-slate-500">
                          {[formatPhone(l.phone), l.email, l.city, l.teamSize && `${l.teamSize} pessoas`].filter(Boolean).join(" · ")} · {formatDate(l.createdAt, true)}
                        </div>
                      </div>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </summary>
                    <div className="grid gap-4 border-t border-slate-100 bg-slate-50/50 px-5 py-4 md:grid-cols-2">
                      <div className="space-y-3 text-sm">
                        {l.message && <p className="whitespace-pre-line rounded-lg bg-white p-3 ring-1 ring-slate-200">“{l.message}”</p>}
                        <div className="flex flex-wrap gap-2">
                          {wa && (
                            <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-sm bg-[#25D366] text-white hover:bg-[#1ebe57]">
                              Chamar no WhatsApp
                            </a>
                          )}
                          {l.email && (
                            <a href={`mailto:${l.email}`} className="btn-secondary btn-sm">
                              Enviar e-mail
                            </a>
                          )}
                        </div>
                        {l.referrerName && (
                          <div className="rounded-lg bg-amber-50 p-3 text-amber-900 ring-1 ring-amber-200">
                            <div className="font-medium">Indicação de {l.referrerName}</div>
                            {l.referralRewardedAt ? (
                              <p className="text-xs">Mês grátis já dado em {formatDate(l.referralRewardedAt)}.</p>
                            ) : (
                              <>
                                <p className="text-xs">Quando este interessado virar cliente pagante, dê o mês grátis: soma 30 dias ao “pago até” de {l.referrerName}.</p>
                                <ActionForm action={rewardReferralAction} resultText="Pronto: {company} pago até {paidUntil}." className="mt-2">
                                  <input type="hidden" name="id" value={l.id} />
                                  <SubmitButton className="btn-secondary btn-sm" pendingText="Dando...">
                                    Dar 1 mês grátis para quem indicou
                                  </SubmitButton>
                                </ActionForm>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                      <ActionForm action={updateLeadAction} success="Salvo." className="space-y-2">
                        <input type="hidden" name="id" value={l.id} />
                        <select name="status" defaultValue={l.status} className="input">
                          {Object.entries(STATUS).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                        <textarea name="notes" defaultValue={l.notes} className="input min-h-20" placeholder="Anotações (o que conversaram, próximo passo...)" />
                        <SubmitButton className="btn-secondary btn-sm">Salvar</SubmitButton>
                      </ActionForm>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty title="Nenhum interessado ainda" text="Quando alguém preencher o formulário da página de vendas, aparece aqui e você recebe um e-mail." />
        )}
      </Card>
    </>
  );
}
