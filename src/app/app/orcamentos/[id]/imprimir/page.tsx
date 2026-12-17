import { notFound } from "next/navigation";
import { requireCompany } from "@/server/auth";
import { getBudget } from "@/server/budgets";
import { getSettings } from "@/server/settings";
import { ProposalView } from "@/components/proposal-view";
import { PrintButton } from "@/components/print-button";
import Link from "next/link";

export const metadata = { title: "Imprimir proposta" };

export default async function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireCompany();
  const { id } = await params;
  const [b, settings] = await Promise.all([getBudget(ctx, id), getSettings(ctx.companyId)]);
  if (!b) notFound();
  return (
    <div className="mx-auto max-w-4xl">
      <div className="no-print mb-4 flex items-center justify-between">
        <Link href={`/app/orcamentos/${id}`} className="text-sm text-slate-500 hover:text-slate-800">
          ← Voltar
        </Link>
        <PrintButton />
      </div>
      <ProposalView budget={b} settings={settings} companyName={ctx.companyName} />
    </div>
  );
}
