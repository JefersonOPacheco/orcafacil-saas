import Link from "next/link";
import { requireCompany } from "@/server/auth";
import { activeUsers, companyPlan } from "@/server/plan";
import { Card, PageHeader } from "@/components/ui";
import { FEATURE_LABEL, PLANS, USER_PACK, type Feature } from "@/lib/plans";

export const metadata = { title: "Meu plano" };

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ recurso?: string }> }) {
  const ctx = await requireCompany();
  const { recurso } = await searchParams;
  const [plan, used] = await Promise.all([companyPlan(ctx.companyId), activeUsers(ctx.companyId)]);
  const blocked = recurso && recurso in FEATURE_LABEL ? FEATURE_LABEL[recurso as Feature] : null;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const ask = (assunto: string) => `/app/suporte?tipo=FINANCEIRO&assunto=${encodeURIComponent(assunto)}`;

  return (
    <>
      <PageHeader title="Meu plano" subtitle="O que está incluído e como ter mais." />
      {blocked && (
        <div className="mb-6 rounded-xl border border-brand/30 bg-brand/5 p-5">
          <div className="font-semibold text-slate-900">“{blocked}” não faz parte do seu plano.</div>
          <p className="mt-1 text-sm text-slate-600">Esse recurso está no plano Profissional. {ctx.role === "OWNER" ? "Fale com a gente para mudar de plano." : "Peça ao administrador da empresa."}</p>
          {ctx.role === "OWNER" && (
            <Link href={ask("Quero mudar para o plano Profissional")} className="btn-primary mt-3 inline-block">
              Quero o Profissional
            </Link>
          )}
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Seu plano" className="lg:col-span-2">
          <div className="text-2xl font-bold text-slate-900">{plan.label}</div>
          <p className="mt-1 text-sm text-slate-600">{plan.summary}</p>
          <ul className="mt-5 space-y-2 text-sm">
            {(Object.keys(FEATURE_LABEL) as Feature[]).map((f) => (
              <li key={f} className={plan.features[f] ? "text-slate-800" : "text-slate-400"}>
                {plan.features[f] ? "✓" : "✕"} {FEATURE_LABEL[f]}
              </li>
            ))}
            <li className="text-slate-800">✓ Orçamentos ilimitados e proposta com assinatura</li>
            <li className={plan.siteEnabled ? "text-slate-800" : "text-slate-400"}>
              {plan.siteEnabled ? "✓ Site da empresa (opcional contratado)" : "✕ Site da empresa — opcional, contrate quando quiser"}
            </li>
          </ul>
          {plan.paidUntil && (
            <p className={`mt-5 text-sm ${plan.paidUntil < today ? "font-semibold text-red-600" : "text-slate-500"}`}>
              {plan.paidUntil < today ? "Pagamento em aberto desde " : "Pago até "}
              {plan.paidUntil.split("-").reverse().join("/")}
            </p>
          )}
        </Card>
        <Card title="Usuários">
          <div className="text-3xl font-bold text-slate-900">
            {used}
            {plan.limit !== null && <span className="text-lg text-slate-400"> / {plan.limit}</span>}
          </div>
          <p className="mt-1 text-sm text-slate-500">{plan.limit !== null ? `ativos${plan.extraUsers ? ` (inclui ${plan.extraUsers} extras)` : ""}` : "sem limite"}</p>
          {plan.limit !== null && (
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className={`h-full rounded-full ${used >= plan.limit ? "bg-amber-500" : "bg-brand"}`} style={{ width: `${Math.min(100, Math.round((used / plan.limit) * 100))}%` }} />
            </div>
          )}
          {ctx.role === "OWNER" && (
            <Link href={ask(`Quero mais ${USER_PACK} usuários`)} className="btn-secondary mt-5 block text-center">
              + {USER_PACK} usuários
            </Link>
          )}
        </Card>
      </div>
      {ctx.role === "OWNER" && (
        <Card title="Outros planos e serviços" className="mt-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(PLANS)
              .filter(([k, p]) => !p.hidden && k !== plan.key)
              .map(([k, p]) => (
                <div key={k} className="rounded-lg border border-slate-200 p-4">
                  <div className="font-semibold">{p.label}</div>
                  <p className="mt-1 text-sm text-slate-600">{p.summary}</p>
                  <Link href={ask(`Quero mudar para o plano ${p.label}`)} className="mt-3 inline-block text-sm font-semibold text-brand">
                    Quero este →
                  </Link>
                </div>
              ))}
            <div className="rounded-lg border border-slate-200 p-4">
              <div className="font-semibold">Implantação assistida</div>
              <p className="mt-1 text-sm text-slate-600">A gente cadastra seus materiais, preços, kits e equipe, e treina o time.</p>
              <Link href={ask("Quero a implantação assistida")} className="mt-3 inline-block text-sm font-semibold text-brand">
                Quero ajuda →
              </Link>
            </div>
          </div>
        </Card>
      )}
    </>
  );
}
