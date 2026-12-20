import { requireCompany } from "@/server/auth";
import { FilePicker } from "@/components/file-picker";
import { listMaterials } from "@/server/catalog";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { importMaterialsAction, saveMaterialAction } from "@/actions/catalog";
import { centsToInput, formatMoney, formatNumber, unitShort, UNIT_LABELS } from "@/lib/calc";
import { isPriceStale, shortDate, STALE_PRICE_DAYS } from "@/lib/materials";
import { CatalogTabs } from "../tabs";
import { ExportButtons } from "@/components/export-buttons";

export const metadata = { title: "Materiais" };

type M = Awaited<ReturnType<typeof listMaterials>>[number];

function MaterialFields({ m, categories }: { m?: M; categories: string[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-12">
      {m && <input type="hidden" name="id" value={m.id} />}
      <label className="block sm:col-span-2">
        <span className="label">Código (SKU)</span>
        <input name="sku" defaultValue={m?.sku} placeholder={m ? undefined : "automático"} maxLength={40} className="input font-mono uppercase" />
      </label>
      <label className="block sm:col-span-4">
        <span className="label">Nome *</span>
        <input name="name" required defaultValue={m?.name} className="input" />
      </label>
      <label className="block sm:col-span-2">
        <span className="label">Categoria</span>
        <input name="category" defaultValue={m?.category ?? "Geral"} list="mat-categories" className="input" />
      </label>
      <label className="block sm:col-span-2">
        <span className="label">Preço (R$) *</span>
        <input name="price" required inputMode="decimal" defaultValue={m ? centsToInput(m.priceCents) : ""} className="input" />
      </label>
      <label className="flex items-end gap-2 pb-2 text-sm sm:col-span-2">
        <input type="checkbox" name="active" defaultChecked={m?.active ?? true} className="h-4 w-4" /> Ativo
      </label>
      <label className="block sm:col-span-4">
        <span className="label">Embalagem (como aparece na proposta)</span>
        <input name="packageLabel" required defaultValue={m?.packageLabel ?? "Unidade"} placeholder="Ex.: Caixa c/ 1000" className="input" />
      </label>
      <label className="block sm:col-span-3">
        <span className="label">Quantidade na embalagem</span>
        <input name="packageSize" required inputMode="decimal" defaultValue={m ? String(m.packageSize).replace(".", ",") : "1"} className="input" />
      </label>
      <label className="block sm:col-span-3">
        <span className="label">Unidade dessa quantidade</span>
        <select name="baseUnit" defaultValue={m?.baseUnit ?? "un"} className="input">
          {Object.entries(UNIT_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.short} — {v.long}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-end sm:col-span-2">
        <SubmitButton className="btn-primary w-full">Salvar</SubmitButton>
      </div>
      <datalist id="mat-categories">
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
    </div>
  );
}

export default async function MaterialsPage() {
  const ctx = await requireCompany(["OWNER"]);
  const materials = await listMaterials(ctx.companyId);
  const categories = [...new Set(materials.map((m) => m.category))];
  const stale = materials.filter((m) => m.active && isPriceStale(m.priceUpdatedAt)).length;
  return (
    <>
      <PageHeader title="Serviços e materiais" subtitle="Preço por embalagem de compra. Os kits convertem o consumo por m² em embalagens." />
      <CatalogTabs current="materiais" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Novo material" className="lg:col-span-2">
          <ActionForm action={saveMaterialAction} success="Material cadastrado." resetOnSuccess>
            <MaterialFields categories={categories} />
          </ActionForm>
        </Card>
        <Card title="Planilha">
          <p className="text-sm text-slate-600">
            Atualize preços em massa: baixe a planilha, edite no Excel e importe. A atualização é feita pelo <strong>código (SKU)</strong> — o nome pode mudar livremente.
            Linhas sem código viram materiais novos.
          </p>
          <div className="mt-3">
            <ExportButtons kind="materiais" label="Baixar" />
          </div>
          <ActionForm action={importMaterialsAction} className="mt-4 space-y-2" resultText="{created} criados, {updated} atualizados. {errors}">
            <FilePicker name="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required buttonText="Escolher planilha" emptyText="Nenhuma planilha escolhida" />
            <SubmitButton className="btn-secondary btn-sm" pendingText="Importando...">
              Importar planilha (Excel ou CSV)
            </SubmitButton>
          </ActionForm>
        </Card>
      </div>

      {stale > 0 && (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>
            {stale} {stale === 1 ? "material está" : "materiais estão"} com preço de mais de {STALE_PRICE_DAYS} dias.
          </strong>{" "}
          Confira com a loja: baixe a planilha, atualize os preços e importe de volta (ou abra o material e salve). Salvar marca o preço como conferido hoje.
        </div>
      )}

      <Card title={`${materials.length} materiais`} className="mt-6" padded={false}>
        {categories.map((cat) => (
          <div key={cat}>
            <div className="bg-slate-50 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{cat}</div>
            <ul className="divide-y divide-slate-100">
              {materials
                .filter((m) => m.category === cat)
                .map((m) => (
                  <li key={m.id}>
                    <details className="group">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 hover:bg-slate-50">
                        <span>
                          <span className="mr-2 font-mono text-xs text-slate-400">{m.sku}</span>
                          <span className="font-medium">{m.name}</span> {!m.active && <Badge>Inativo</Badge>}
                          <span className="block text-xs text-slate-500">
                            {m.packageLabel} · {formatNumber(m.packageSize)} {unitShort(m.baseUnit)}
                          </span>
                        </span>
                        <span className="text-right">
                          <span className="block font-medium tabular-nums">{formatMoney(m.priceCents)}</span>
                          {isPriceStale(m.priceUpdatedAt) ? (
                            <span className="block text-xs font-medium text-amber-700" title={`Preço de mais de ${STALE_PRICE_DAYS} dias — confira com a loja`}>
                              ⚠ Preço antigo · {shortDate(m.priceUpdatedAt)}
                            </span>
                          ) : (
                            <span className="block text-xs text-slate-500">Atualizado em {shortDate(m.priceUpdatedAt)}</span>
                          )}
                          <span className="text-xs text-brand group-open:hidden">Editar</span>
                        </span>
                      </summary>
                      <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-4">
                        <ActionForm action={saveMaterialAction} success="Material atualizado.">
                          <MaterialFields m={m} categories={categories} />
                        </ActionForm>
                      </div>
                    </details>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </Card>
    </>
  );
}
