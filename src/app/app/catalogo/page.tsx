import { requireCompany } from "@/server/auth";
import { getServiceStages, listServices } from "@/server/catalog";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ServiceForm } from "@/components/catalog-forms";
import { ImageUpload } from "@/components/image-upload";
import { serviceImageAction } from "@/actions/catalog";
import { formatMoney, unitShort } from "@/lib/calc";
import { CatalogTabs } from "./tabs";
import { ExportButtons } from "@/components/export-buttons";

export const metadata = { title: "Serviços" };

export default async function ServicesPage() {
  const ctx = await requireCompany(["OWNER"]);
  const services = await listServices(ctx.companyId);
  const stages = await Promise.all(services.map((s) => getServiceStages(ctx.companyId, s.id)));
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
    </>
  );
}
