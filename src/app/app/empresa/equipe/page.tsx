import { requireCompany } from "@/server/auth";
import { getSettings } from "@/server/settings";
import { listDepartments } from "@/server/team";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { saveBusinessAction } from "@/actions/site";
import { deleteDepartmentAction, saveDepartmentAction } from "@/actions/team";
import { SETTINGS_SUBTITLE, SETTINGS_TITLE, SettingsTabs } from "../tabs";

export const metadata = { title: "Equipe e permissões" };

const PERMS = [
  ["collab_budgets", "budgets", "Montar orçamentos e ver valores", "Só os orçamentos dele, e o gestor aprova antes de ir para o cliente."],
  ["collab_clients", "clients", "Ver e cadastrar clientes", "Abre a aba Clientes e a busca de clientes no orçamento."],
  ["collab_projectUpdates", "projectUpdates", "Concluir etapas e enviar fotos das obras", "Só nas obras em que ele é o responsável."],
] as const;

export default async function TeamSettingsPage() {
  const ctx = await requireCompany(["OWNER"]);
  const [depts, settings] = await Promise.all([listDepartments(ctx.companyId), getSettings(ctx.companyId)]);
  const b = settings.business;
  return (
    <>
      <PageHeader title={SETTINGS_TITLE} subtitle={SETTINGS_SUBTITLE} />
      <SettingsTabs current="equipe" />
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card title="Perfis de acesso">
            <div className="grid gap-3 text-sm sm:grid-cols-3">
              {[
                ["Administrador", "Tudo: configurações, equipe, catálogo, site e todos os números."],
                ["Gestor", "Orçamentos dele e da equipe, aprovações, clientes, obras, agenda e desempenho."],
                ["Colaborador", "Por padrão, só as obras em que é responsável. Você libera mais abaixo."],
              ].map(([t, d]) => (
                <div key={t} className="rounded-lg bg-slate-50 p-3">
                  <div className="font-semibold text-slate-800">{t}</div>
                  <p className="mt-1 text-xs text-slate-500">{d}</p>
                </div>
              ))}
            </div>
          </Card>
          <Card title="O que o colaborador pode fazer">
            <ActionForm action={saveBusinessAction} success="Permissões salvas." className="space-y-4">
              <input type="hidden" name="_secao" value="permissoes" />
              {PERMS.map(([name, key, label, help]) => (
                <label key={name} className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm hover:bg-slate-50">
                  <input type="checkbox" name={name} defaultChecked={b.collaborator[key]} className="mt-0.5 h-4 w-4" />
                  <span>
                    <span className="block font-medium text-slate-800">{label}</span>
                    <span className="text-xs text-slate-500">{help}</span>
                  </span>
                </label>
              ))}
              <SubmitButton>Salvar permissões</SubmitButton>
            </ActionForm>
          </Card>
        </div>
        <div className="lg:col-span-2">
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
        </div>
      </div>
    </>
  );
}
