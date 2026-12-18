import { requireCompany } from "@/server/auth";
import { getSettings } from "@/server/settings";
import { Card, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { saveBusinessAction } from "@/actions/site";
import { SETTINGS_SUBTITLE, SETTINGS_TITLE, SettingsTabs } from "../tabs";

export const metadata = { title: "Propostas" };

export default async function ProposalSettingsPage() {
  const ctx = await requireCompany(["OWNER"]);
  const b = (await getSettings(ctx.companyId)).business;
  return (
    <>
      <PageHeader title={SETTINGS_TITLE} subtitle={SETTINGS_SUBTITLE} />
      <SettingsTabs current="propostas" />
      <Card title="Regras e textos das propostas" className="max-w-3xl">
        <ActionForm action={saveBusinessAction} success="Propostas atualizadas." className="space-y-5">
          <input type="hidden" name="_secao" value="propostas" />
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Validade padrão (dias)</span>
              <input name="validityDays" type="number" min={1} max={365} defaultValue={b.validityDays} className="input" />
              <span className="mt-1 block text-xs text-slate-500">Depois disso, o link da proposta vence.</span>
            </label>
            <label className="block">
              <span className="label">Desconto máximo do colaborador (%)</span>
              <input name="maxDiscountCollaborator" inputMode="decimal" defaultValue={String(b.maxDiscountCollaborator).replace(".", ",")} className="input" />
              <span className="mt-1 block text-xs text-slate-500">Acima disso, só o gestor ou o administrador.</span>
            </label>
          </div>
          <label className="block">
            <span className="label">Condições de pagamento</span>
            <textarea name="paymentTerms" defaultValue={b.paymentTerms} className="input min-h-20" maxLength={1000} />
          </label>
          <label className="block">
            <span className="label">Termos da proposta</span>
            <textarea name="proposalTerms" defaultValue={b.proposalTerms} className="input min-h-28" maxLength={2000} />
            <span className="mt-1 block text-xs text-slate-500">Aparecem no final de toda proposta, antes da assinatura.</span>
          </label>
          <SubmitButton>Salvar</SubmitButton>
        </ActionForm>
      </Card>
    </>
  );
}
