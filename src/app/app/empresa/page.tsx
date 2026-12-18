import { requireCompany } from "@/server/auth";
import { listDepartments } from "@/server/team";
import { getSettings } from "@/server/settings";
import { emailConfigured } from "@/server/email";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { deleteDepartmentAction, saveDepartmentAction } from "@/actions/team";
import { saveBusinessAction } from "@/actions/site";
import { CompanyAddressFields, MaterialOriginFields } from "@/components/company-address";
import { MaskedInput } from "@/components/masked-input";

export const metadata = { title: "Configurações da empresa" };

export default async function CompanySettingsPage() {
  const ctx = await requireCompany(["OWNER"]);
  const [depts, settings] = await Promise.all([listDepartments(ctx.companyId), getSettings(ctx.companyId)]);
  return (
    <>
      <PageHeader title="Configurações da empresa" subtitle="Dados da empresa, departamentos e regras das propostas." />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="Dados da empresa e propostas" className="lg:col-span-3">
          <ActionForm action={saveBusinessAction} success="Dados salvos." className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="label">Nome da empresa (exibição)</span>
                <input name="companyName" defaultValue={ctx.companyName} className="input" required />
              </label>
              <label className="block">
                <span className="label">Razão social</span>
                <input name="legalName" defaultValue={settings.business.legalName} className="input" />
              </label>
              <label className="block">
                <span className="label">CNPJ / CPF</span>
                <MaskedInput mask="document" name="document" defaultValue={settings.business.document} />
              </label>
              <label className="block">
                <span className="label">Validade padrão da proposta (dias)</span>
                <input name="validityDays" type="number" min={1} max={365} defaultValue={settings.business.validityDays} className="input" />
              </label>
              <label className="block">
                <span className="label">Desconto máximo do colaborador (%)</span>
                <input name="maxDiscountCollaborator" inputMode="decimal" defaultValue={settings.business.maxDiscountCollaborator} className="input" />
              </label>
              <label className="block">
                <span className="label">Link de acompanhamento da obra fica aberto por (dias após concluir)</span>
                <input name="trackLinkDays" type="number" min={1} max={365} defaultValue={settings.business.trackLinkDays} className="input" />
              </label>
            </div>
            <fieldset className="space-y-4 rounded-lg border border-slate-200 p-4">
              <legend className="px-1 text-sm font-semibold text-slate-800">Endereço da empresa</legend>
              <CompanyAddressFields initial={settings.business.address} />
            </fieldset>
            <fieldset className="space-y-4 rounded-lg border border-slate-200 p-4">
              <legend className="px-1 text-sm font-semibold text-slate-800">Saída do material (para o frete)</legend>
              <MaterialOriginFields initial={settings.business.materialOrigin} />
            </fieldset>
            <fieldset className="grid gap-4 rounded-lg border border-slate-200 p-4 sm:grid-cols-2">
              <legend className="px-1 text-sm font-semibold text-slate-800">Materiais, frete e agenda</legend>
              <label className="block">
                <span className="label">Margem padrão sobre materiais (%)</span>
                <input name="materialsMarkupPercent" inputMode="decimal" defaultValue={String(settings.business.materialsMarkupPercent).replace(".", ",")} className="input" />
                <span className="mt-1 block text-xs text-slate-500">Lucro na revenda do material. Dá para mudar em cada proposta.</span>
              </label>
              <label className="block">
                <span className="label">Frete: valor por km (R$)</span>
                <input name="freightPerKm" inputMode="decimal" defaultValue={String(settings.business.freightPerKm).replace(".", ",")} className="input" placeholder="Ex.: 2,50" />
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input type="checkbox" name="freightRoundTrip" defaultChecked={settings.business.freightRoundTrip} className="h-4 w-4" /> Cobrar ida e volta
                </label>
              </label>
              <label className="block">
                <span className="label">Frete mínimo (R$)</span>
                <input name="freightMin" inputMode="decimal" defaultValue={String(settings.business.freightMin).replace(".", ",")} className="input" placeholder="Ex.: 100,00" />
                <span className="mt-1 block text-xs text-slate-500">Vale quando a conta pelos km dá menos que isso (obra perto).</span>
              </label>
              <label className="block">
                <span className="label">Obras ao mesmo tempo (limite da agenda)</span>
                <input name="maxConcurrentProjects" type="number" min={1} max={50} defaultValue={settings.business.maxConcurrentProjects} className="input" />
                <span className="mt-1 block text-xs text-slate-500">A agenda avisa quando um dia passar desse número.</span>
              </label>
            </fieldset>
            <fieldset className="space-y-3 rounded-lg border border-slate-200 p-4">
              <legend className="px-1 text-sm font-semibold text-slate-800">O que o colaborador pode fazer</legend>
              <p className="text-xs text-slate-500">Administrador e gestor podem tudo. Por padrão, o colaborador só acompanha as obras em que é responsável, sem ver valores.</p>
              {(
                [
                  ["collab_budgets", "budgets", "Montar orçamentos e ver valores", "Só os orçamentos dele, e o gestor aprova antes de ir para o cliente."],
                  ["collab_clients", "clients", "Ver e cadastrar clientes", "Abre a aba Clientes e a busca de clientes no orçamento."],
                  ["collab_projectUpdates", "projectUpdates", "Concluir etapas e enviar fotos das obras", "Só nas obras em que ele é o responsável."],
                ] as const
              ).map(([name, key, label, help]) => (
                <label key={name} className="flex items-start gap-3 text-sm">
                  <input type="checkbox" name={name} defaultChecked={settings.business.collaborator[key]} className="mt-0.5 h-4 w-4" />
                  <span>
                    <span className="block font-medium text-slate-800">{label}</span>
                    <span className="text-xs text-slate-500">{help}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <label className="block">
              <span className="label">Condições de pagamento</span>
              <textarea name="paymentTerms" defaultValue={settings.business.paymentTerms} className="input min-h-20" maxLength={1000} />
            </label>
            <label className="block">
              <span className="label">Termos da proposta</span>
              <textarea name="proposalTerms" defaultValue={settings.business.proposalTerms} className="input min-h-28" maxLength={2000} />
            </label>
            <SubmitButton>Salvar</SubmitButton>
          </ActionForm>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card title="Departamentos" padded={false}>
            <ul className="divide-y divide-slate-100">
              {depts.map((d) => (
                <li key={d.id} className="px-5 py-3">
                  <details>
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                      <span className="font-medium">
                        {d.name} {!d.active && <Badge>Inativo</Badge>}
                      </span>
                      <span className="text-xs text-slate-500">
                        {d.people} {d.people === 1 ? "pessoa" : "pessoas"} · <span className="text-brand">editar</span>
                      </span>
                    </summary>
                    <ActionForm action={saveDepartmentAction} success="Salvo." className="mt-3 space-y-2">
                      <input type="hidden" name="id" value={d.id} />
                      <div className="flex gap-2">
                        <input name="name" defaultValue={d.name} required className="input" aria-label="Nome do departamento" />
                        <input name="sortOrder" defaultValue={d.sortOrder} className="input w-16" inputMode="numeric" aria-label="Ordem" />
                      </div>
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" name="active" defaultChecked={d.active} className="h-4 w-4" /> Ativo
                      </label>
                      <div className="flex gap-2">
                        <SubmitButton className="btn-secondary btn-sm">Salvar</SubmitButton>
                      </div>
                    </ActionForm>
                    <div className="mt-2">
                      <ActionButton
                        action={deleteDepartmentAction}
                        fields={{ id: d.id }}
                        className="btn-ghost btn-sm text-red-600"
                        confirmText={`Excluir o departamento "${d.name}"? ${d.people ? "As pessoas dele ficarão sem departamento." : ""}`}
                      >
                        Excluir
                      </ActionButton>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
            <ActionForm action={saveDepartmentAction} resetOnSuccess success="Departamento criado." className="flex gap-2 border-t border-slate-100 p-4">
              <input name="name" required placeholder="Novo departamento (ex.: Compras)" className="input" />
              <SubmitButton className="btn-primary">Adicionar</SubmitButton>
            </ActionForm>
            <p className="px-5 pb-4 text-xs text-slate-500">Departamentos servem para organizar a equipe. As permissões continuam sendo definidas pelo tipo de acesso de cada pessoa.</p>
          </Card>

          <Card title="E-mails do sistema">
            <p className="text-sm text-slate-600">
              {emailConfigured()
                ? "Ativo. Novos acessos e senhas redefinidas são enviados por e-mail automaticamente, com o nome e a cor da sua empresa."
                : "Ainda não configurado pelo suporte da plataforma. Enquanto isso, as senhas temporárias aparecem na tela."}
            </p>
            {settings.content.contact.email && <p className="mt-2 text-xs text-slate-500">Respostas aos e-mails vão para {settings.content.contact.email}.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
