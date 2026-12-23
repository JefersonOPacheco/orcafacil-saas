import type { Metadata } from "next";
import { getPublicBudget, recordProposalView } from "@/server/budgets";
import { getSession } from "@/server/auth";
import { parseBusiness, parseContent, parseTheme, themeCssVars } from "@/lib/site-schema";
import { ProposalView } from "@/components/proposal-view";
import { SignForm } from "@/components/sign-form";
import { PrintButton } from "@/components/print-button";
import { formatMoney } from "@/lib/calc";
import { formatDate } from "@/components/ui";
import { planOf } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Proposta", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function PublicProposal({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await getPublicBudget(token);
  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="card max-w-md p-8 text-center">
          <h1 className="text-lg font-semibold">Link indisponível</h1>
          <p className="mt-2 text-sm text-slate-600">Este link de proposta não existe mais ou foi substituído por um novo. Peça à empresa que envie o link atualizado.</p>
        </div>
      </main>
    );
  }
  const { budget, company, settings: raw } = data;
  const session = await getSession();
  await recordProposalView(token, session?.company?.companyId ?? null).catch(() => {});
  const settings = {
    theme: parseTheme(raw?.theme),
    content: parseContent(raw?.content),
    business: parseBusiness(raw?.business),
    logoAssetId: raw?.logoAssetId ?? null,
    faviconAssetId: raw?.faviconAssetId ?? null,
    heroAssetId: raw?.heroAssetId ?? null,
    aboutAssetId: raw?.aboutAssetId ?? null,
  };
  const expired = budget.status === "SENT" && budget.expiresAt && new Date(budget.expiresAt) < new Date();
  const wa = settings.content.contact.whatsapp.replace(/\D/g, "");

  return (
    <div style={themeCssVars(settings.theme) as React.CSSProperties} className="min-h-screen bg-slate-100 py-6 sm:py-10">
      <div className="mx-auto max-w-4xl space-y-6 px-3 sm:px-6">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">
            Proposta de <strong>{company.name}</strong> para {budget.client?.name}
          </p>
          <PrintButton label="Baixar PDF" />
        </div>

        {budget.status === "ACCEPTED" && (
          <div className="no-print rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
            <div className="text-lg font-semibold">Proposta aprovada. Obrigado!</div>
            <p className="text-sm">Assinada em {formatDate(budget.clientSignedAt, true)}. A {company.name} vai entrar em contato para combinar o início.</p>
            {budget.project?.trackToken && budget.project.status !== "CANCELLED" && planOf(company.plan).features.projects && (
              <a href={`/acompanhar/${budget.project.trackToken}`} className="mt-3 inline-block rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
                Acompanhar a obra →
              </a>
            )}
          </div>
        )}
        {budget.status === "DECLINED" && (
          <div className="no-print rounded-xl border border-slate-200 bg-white p-5 text-slate-700">Você recusou esta proposta. Se mudar de ideia, fale com a {company.name}.</div>
        )}
        {expired && (
          <div className="no-print rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900">Esta proposta venceu em {formatDate(budget.expiresAt)}. Fale com a empresa para receber uma atualizada.</div>
        )}

        <ProposalView budget={budget} settings={settings} companyName={company.name} />

        {budget.status === "SENT" && !expired && (
          <section id="aprovar" className="no-print card scroll-mt-6 p-6">
            <h2 className="text-lg font-semibold">Aprovar proposta</h2>
            <p className="mb-5 mt-1 text-sm text-slate-600">Valor total: {formatMoney(budget.totalCents)} · válida até {formatDate(budget.expiresAt)}</p>
            <SignForm token={token} defaultName={budget.client?.name ?? ""} total={formatMoney(budget.totalCents)} />
          </section>
        )}

        {wa && (
          <p className="no-print text-center text-sm text-slate-600">
            Dúvidas?{" "}
            <a className="font-semibold text-brand hover:underline" href={`https://wa.me/${wa.length <= 11 ? "55" + wa : wa}`} target="_blank" rel="noopener noreferrer">
              Fale com a {company.name} no WhatsApp
            </a>
          </p>
        )}
      </div>
      {budget.status === "SENT" && !expired && (
        <>
          <div className="h-20" aria-hidden />
          {/* Barra fixa: o cliente vê o total e vai direto para a assinatura, sem procurar no fim da página. */}
          <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
            <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 sm:px-6">
              <div className="min-w-0 leading-tight">
                <div className="text-xs text-slate-500">Valor total</div>
                <div className="truncate text-lg font-bold text-slate-900">{formatMoney(budget.totalCents)}</div>
              </div>
              <a href="#aprovar" className="shrink-0 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white shadow-md hover:opacity-90">
                Aprovar proposta
              </a>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
