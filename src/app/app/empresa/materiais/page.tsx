import { requireCompany } from "@/server/auth";
import { getSettings } from "@/server/settings";
import { Card, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { saveBusinessAction } from "@/actions/site";
import { SETTINGS_SUBTITLE, SETTINGS_TITLE, SettingsTabs } from "../tabs";
import { MaterialOriginFields } from "@/components/company-address";
import { formatMoney } from "@/lib/calc";
import { MaskedInput } from "@/components/masked-input";

export const metadata = { title: "Materiais e frete" };

const br = (n: number) => String(n).replace(".", ",");

export default async function MaterialSettingsPage() {
  const ctx = await requireCompany(["OWNER"]);
  const b = (await getSettings(ctx.companyId)).business;
  const exampleKm = 15;
  const example = Math.max(exampleKm * (b.freightRoundTrip ? 2 : 1) * b.freightPerKm, b.freightMin);
  return (
    <>
      <PageHeader title={SETTINGS_TITLE} subtitle={SETTINGS_SUBTITLE} />
      <SettingsTabs current="materiais" />
      <ActionForm action={saveBusinessAction} success="Materiais e frete atualizados." className="grid gap-6 lg:grid-cols-2">
        <input type="hidden" name="_secao" value="materiais" />
        <Card title="Lucro na revenda de materiais">
          <label className="block">
            <span className="label">Margem padrão sobre o custo (%)</span>
            <input name="materialsMarkupPercent" inputMode="decimal" defaultValue={br(b.materialsMarkupPercent)} className="input max-w-[12rem]" />
          </label>
          <p className="mt-2 text-sm text-slate-600">
            Com 20%, a placa que custa R$ 100 vai para a proposta por R$ 120. O cliente vê só o preço final; o custo e o lucro ficam em “Detalhes internos” no orçamento, onde também dá para mudar a margem de uma proposta.
          </p>
        </Card>
        <Card title="Frete dos materiais">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Valor por km (R$)</span>
              <input name="freightPerKm" inputMode="decimal" defaultValue={br(b.freightPerKm)} className="input" placeholder="Ex.: 3,00" />
            </label>
            <label className="block">
              <span className="label">Frete mínimo (R$)</span>
              <input name="freightMin" inputMode="decimal" defaultValue={br(b.freightMin)} className="input" placeholder="Ex.: 100,00" />
            </label>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" name="freightRoundTrip" defaultChecked={b.freightRoundTrip} className="h-4 w-4" /> Cobrar ida e volta
          </label>
          {b.freightPerKm > 0 && (
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
              Exemplo: obra a {exampleKm} km → frete de <strong>{formatMoney(Math.round(example * 100))}</strong>.
            </p>
          )}
        </Card>
        <Card title="Loja onde você compra o material" className="lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Nome da loja</span>
              <input name="supplierName" defaultValue={b.supplierName} className="input" placeholder="Ex.: Obramax Butantã" maxLength={80} />
            </label>
            <label className="block">
              <span className="label">WhatsApp da loja</span>
              <MaskedInput mask="phone" name="supplierWhatsapp" defaultValue={b.supplierWhatsapp} />
            </label>
          </div>
          <p className="mt-2 text-xs text-slate-500">Em cada orçamento aparece o botão “Pedir cotação”, que manda a lista de materiais com as quantidades direto para essa conversa.</p>
        </Card>
        <Card title="De onde sai o material" className="lg:col-span-2">
          <MaterialOriginFields initial={b.materialOrigin} />
          <p className="mt-3 text-xs text-slate-500">A distância até a obra é calculada a partir daqui, de carro. Em cada orçamento dá para trocar a saída.</p>
        </Card>
        <div className="lg:col-span-2">
          <SubmitButton>Salvar materiais e frete</SubmitButton>
        </div>
      </ActionForm>
    </>
  );
}
