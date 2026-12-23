import { requireCompany } from "@/server/auth";
import { getServiceStages, listServices } from "@/server/catalog";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ServiceForm } from "@/components/catalog-forms";
import { ImageUpload } from "@/components/image-upload";
import { completeCatalogAction, serviceImageAction } from "@/actions/catalog";
import { ActionForm, SubmitButton } from "@/components/forms";
import { TEMPLATES, missingServices } from "@/server/templates";
import { formatMoney, unitShort } from "@/lib/calc";
import { CatalogTabs } from "./tabs";
import { ExportButtons } from "@/components/export-buttons";

export const metadata = { title: "Serviços" };

export default async function ServicesPage() {
  const ctx = await requireCompany(["OWNER"]);
  const services = await listServices(ctx.companyId);
  const stages = await Promise.all(services.map((s) => getServiceStages(ctx.companyId, s.id)));
  const areas = TEMPLATES.map((t) => ({ key: t.key, label: t.label, total: t.services.length, missing: missingServices(t, services.map((s) => s.name)) }));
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
      <Card title="Catálogos prontos" className="mt-6">
        <p className="text-sm text-slate-600">
          Serviços, kits e materiais montados com preços e consumos de referência de São Paulo (dez/2026). Adiciona só o que você ainda não tem e não muda nenhum preço
          nem nome seu. Depois é só ajustar os preços pelos da sua loja.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {areas.map((t) => (
            <div key={t.key} className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4">
              <div>
                <div className="font-semibold text-slate-900">{t.label}</div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {t.missing.length ? `Faltam: ${t.missing.join(", ")}` : "Você já tem todos os serviços desta área."}
                </div>
              </div>
              {t.missing.length > 0 && (
                <ActionForm action={completeCatalogAction} resultText="Pronto: {services} serviços, {kits} kits e {materials} materiais adicionados.">
                  <input type="hidden" name="area" value={t.key} />
                  <SubmitButton className="btn-secondary w-full" pendingText="Adicionando...">
                    {t.missing.length === t.total ? `Adicionar ${t.label.toLowerCase()}` : `Completar ${t.label.toLowerCase()}`}
                  </SubmitButton>
                </ActionForm>
              )}
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
