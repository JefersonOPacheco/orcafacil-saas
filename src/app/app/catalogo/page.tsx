import { requireCompany } from "@/server/auth";
import { getServiceStages, listServices } from "@/server/catalog";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ServiceForm } from "@/components/catalog-forms";
import { ImageUpload } from "@/components/image-upload";
import { completeCatalogAction, serviceImageAction } from "@/actions/catalog";
import { ActionForm, SubmitButton } from "@/components/forms";
import { DRYWALL_TEMPLATE_SUMMARY } from "@/server/templates";
import { formatMoney, unitShort } from "@/lib/calc";
import { CatalogTabs } from "./tabs";
import { ExportButtons } from "@/components/export-buttons";

export const metadata = { title: "Serviços" };

export default async function ServicesPage() {
  const ctx = await requireCompany(["OWNER"]);
  const services = await listServices(ctx.companyId);
  const stages = await Promise.all(services.map((s) => getServiceStages(ctx.companyId, s.id)));
  const have = new Set(services.map((s) => s.name.trim().toLowerCase()));
  const missing = DRYWALL_TEMPLATE_SUMMARY.services.filter((n) => !have.has(n.toLowerCase()) && !DRYWALL_TEMPLATE_SUMMARY.aliasesOf(n).some((a) => have.has(a.toLowerCase())));
  return (
    <>
      <PageHeader title="Serviços e materiais" subtitle="Uma única tabela de preços: o que aparece no site é exatamente o que entra nos orçamentos." actions={<ExportButtons kind="servicos" />} />
      <CatalogTabs current="servicos" />
      <div className="space-y-3">
        {services.map((s, i) => (
          <details key={s.id} className="card group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4">
              <div>
                <div className="flex items-center gap-2 font-semibold">
                  {s.name}
                  {!s.active && <Badge>Inativo</Badge>}
                  {s.active && !s.showOnSite && <Badge tone="amber">Fora do site</Badge>}
                </div>
                <div className="text-sm text-slate-500">{s.description}</div>
              </div>
              <div className="text-right">
                <div className="font-semibold tabular-nums">
                  {formatMoney(s.priceCents)}/{unitShort(s.unit)}
                </div>
                <div className="text-xs text-brand group-open:hidden">Editar</div>
              </div>
            </summary>
            <div className="grid gap-6 border-t border-slate-100 p-5 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <ServiceForm initial={{ ...s, stages: stages[i].map((x) => ({ name: x.name, description: x.description, doneOnAccept: x.doneOnAccept })) }} />
              </div>
              <ImageUpload action={serviceImageAction} fields={{ id: s.id }} currentUrl={s.imageAssetId ? `/api/assets/${s.imageAssetId}` : null} label="Foto do serviço (site)" />
            </div>
          </details>
        ))}
      </div>
      <Card title="Novo serviço" className="mt-6">
        <ServiceForm />
      </Card>
      {missing.length > 0 && (
        <Card title="Catálogo padrão de drywall" className="mt-6">
          <p className="text-sm text-slate-600">
            Revisado com preços e consumos de São Paulo (dez/2026). Adiciona só o que você ainda não tem — não muda nenhum preço nem nome seu.
          </p>
          <p className="mt-2 text-sm text-slate-700">
            Serviços que faltam: <strong>{missing.join(", ")}</strong>.
          </p>
          <ActionForm action={completeCatalogAction} className="mt-3" resultText="Pronto: {services} serviços, {kits} kits e {materials} materiais adicionados.">
            <SubmitButton className="btn-secondary" pendingText="Adicionando...">
              Completar com o catálogo padrão
            </SubmitButton>
          </ActionForm>
        </Card>
      )}
    </>
  );
}
