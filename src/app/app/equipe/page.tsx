import { requireCompany } from "@/server/auth";
import { listTeam } from "@/server/team";
import { Badge, Card, PageHeader, formatDate } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { createMemberAction, resetPasswordAction, updateMemberAction } from "@/actions/team";
import { ROLE_LABEL, type Role } from "@/lib/budget-status";

export const metadata = { title: "Equipe" };

const ROLE_HELP: Record<Role, string> = {
  OWNER: "Acesso total: preços, site, equipe e todos os orçamentos.",
  MANAGER: "Aprova e envia orçamentos dele e da equipe, cuida das obras.",
  COLLABORATOR: "Cria orçamentos e envia para o gestor aprovar.",
};

export default async function TeamPage() {
  const ctx = await requireCompany(["OWNER"]);
  const team = await listTeam(ctx.companyId);
  const managers = team.filter((t) => t.role !== "COLLABORATOR" && t.active);

  return (
    <>
      <PageHeader title="Equipe" subtitle="Quem acessa o sistema e o que cada um pode fazer." />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {team.map((m) => (
            <details key={m.userId} className="card group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4">
                <div>
                  <div className="flex items-center gap-2 font-medium">
                    {m.name} {m.userId === ctx.userId && <span className="text-xs text-slate-400">(você)</span>}
                    {!m.active && <Badge tone="red">Desativado</Badge>}
                    {m.mustChangePassword && m.active && <Badge tone="amber">Primeiro acesso pendente</Badge>}
                  </div>
                  <div className="text-sm text-slate-500">
                    {m.email}
                    {m.managerName ? ` · gestor: ${m.managerName}` : ""}
                  </div>
                </div>
                <div className="text-right">
                  <Badge tone={m.role === "OWNER" ? "violet" : m.role === "MANAGER" ? "blue" : "gray"}>{ROLE_LABEL[m.role]}</Badge>
                  <div className="mt-1 text-xs text-slate-400">{m.lastLogin ? `Último acesso ${formatDate(m.lastLogin)}` : "Nunca acessou"}</div>
                </div>
              </summary>
              <div className="grid gap-6 border-t border-slate-100 p-5 md:grid-cols-2">
                <ActionForm action={updateMemberAction} success="Alterações salvas." className="space-y-3">
                  <input type="hidden" name="userId" value={m.userId} />
                  <label className="block">
                    <span className="label">Nome</span>
                    <input name="name" defaultValue={m.name} className="input" required />
                  </label>
                  <label className="block">
                    <span className="label">Função</span>
                    <select name="role" defaultValue={m.role} className="input">
                      {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABEL[r]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="label">Gestor responsável (para colaboradores)</span>
                    <select name="managerUserId" defaultValue={m.managerUserId ?? ""} className="input">
                      <option value="">Nenhum</option>
                      {managers
                        .filter((x) => x.userId !== m.userId)
                        .map((x) => (
                          <option key={x.userId} value={x.userId}>
                            {x.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="active" defaultChecked={m.active} className="h-4 w-4" /> Acesso ativo
                  </label>
                  <SubmitButton>Salvar</SubmitButton>
                </ActionForm>
                <div>
                  <div className="text-sm font-medium">Senha</div>
                  <p className="mt-1 text-sm text-slate-500">Gera uma senha temporária e encerra as sessões abertas. A pessoa cria a própria senha no próximo acesso.</p>
                  <ActionForm
                    action={resetPasswordAction}
                    confirmText={`Gerar nova senha para ${m.name}?`}
                    className="mt-3"
                    refresh={false}
                    secret={{ field: "password", label: `Senha temporária de ${m.name}` }}
                  >
                    <input type="hidden" name="userId" value={m.userId} />
                    <SubmitButton className="btn-secondary" pendingText="Gerando...">
                      Gerar nova senha
                    </SubmitButton>
                  </ActionForm>
                </div>
              </div>
            </details>
          ))}
        </div>

        <Card title="Adicionar pessoa">
          <ActionForm
            action={createMemberAction}
            className="space-y-3"
            resetOnSuccess
            secret={{ field: "password", label: "Conta criada. Envie para {email} o endereço de login e esta senha temporária:" }}
          >
            <label className="block">
              <span className="label">Nome</span>
              <input name="name" required className="input" />
            </label>
            <label className="block">
              <span className="label">E-mail (login)</span>
              <input name="email" type="email" required className="input" />
            </label>
            <label className="block">
              <span className="label">Função</span>
              <select name="role" defaultValue="COLLABORATOR" className="input">
                {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">Gestor (se colaborador)</span>
              <select name="managerUserId" className="input">
                <option value="">Nenhum</option>
                {managers.map((x) => (
                  <option key={x.userId} value={x.userId}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <SubmitButton className="btn-primary w-full">Criar acesso</SubmitButton>
          </ActionForm>
          <ul className="mt-6 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
            {(Object.keys(ROLE_HELP) as Role[]).map((r) => (
              <li key={r}>
                <strong className="text-slate-700">{ROLE_LABEL[r]}:</strong> {ROLE_HELP[r]}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
