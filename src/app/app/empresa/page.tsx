import { requireCompany } from "@/server/auth";
import { getSettings } from "@/server/settings";
import { Card, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { saveBusinessAction } from "@/actions/site";
import { SETTINGS_SUBTITLE, SETTINGS_TITLE, SettingsTabs } from "./tabs";
import { emailConfigured } from "@/server/email";
import { CompanyAddressFields } from "@/components/company-address";
import { MaskedInput } from "@/components/masked-input";

export const metadata = { title: "Dados da empresa" };

export default async function CompanyDataPage() {
  const ctx = await requireCompany(["OWNER"]);
  const settings = await getSettings(ctx.companyId);
  const b = settings.business;
  return (
    <>
      <PageHeader title={SETTINGS_TITLE} subtitle={SETTINGS_SUBTITLE} />
      <SettingsTabs current="dados" />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="Dados cadastrais" className="lg:col-span-3">
          <ActionForm action={saveBusinessAction} success="Dados salvos." className="space-y-5">
            <input type="hidden" name="_secao" value="dados" />
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="label">Nome da empresa (como aparece no site e no sistema)</span>
                <input name="companyName" defaultValue={ctx.companyName} className="input" required />
              </label>
              <label className="block">
                <span className="label">Razão social</span>
                <input name="legalName" defaultValue={b.legalName} className="input" />
              </label>
              <label className="block">
                <span className="label">CNPJ ou CPF</span>
                <MaskedInput mask="document" name="document" defaultValue={b.document} />
                <span className="mt-1 block text-xs text-slate-500">Aparece no cabeçalho das propostas.</span>
              </label>
            </div>
            <fieldset className="space-y-4 rounded-lg border border-slate-200 p-4">
              <legend className="px-1 text-sm font-semibold text-slate-800">Endereço da empresa</legend>
              <CompanyAddressFields initial={b.address} />
            </fieldset>
            <SubmitButton>Salvar dados</SubmitButton>
          </ActionForm>
        </Card>
        <div className="space-y-6 lg:col-span-2">
          <Card title="Onde mais esses dados aparecem">
            <ul className="space-y-2 text-sm text-slate-600">
              <li>• Cabeçalho das propostas e da cópia assinada.</li>
              <li>• Nome nos e-mails automáticos e no app instalado no celular.</li>
              <li>• O endereço é a saída padrão do material para o frete (dá para mudar em “Materiais e frete”).</li>
              <li>• Telefone, WhatsApp, logo e cores ficam em “Meu site e marca” (ou “Minha marca”).</li>
            </ul>
          </Card>
          <Card title="E-mails do sistema">
            <p className="text-sm text-slate-600">
              {emailConfigured()
                ? "Ativos. Novos acessos, senhas, avisos de proposta e cópias assinadas são enviados automaticamente, com o nome e a cor da sua empresa."
                : "Ainda não configurados pelo suporte da plataforma. Enquanto isso, as senhas temporárias aparecem na tela."}
            </p>
            {settings.content.contact.email && <p className="mt-2 text-xs text-slate-500">Respostas aos e-mails vão para {settings.content.contact.email}.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
