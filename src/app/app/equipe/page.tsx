import Link from "next/link";
import { requireCompany } from "@/server/auth";
import { listDepartments, listTeam, nextEmployeeCode } from "@/server/team";
import { emailConfigured } from "@/server/email";
import { companyPlan } from "@/server/plan";
import { Alert, Badge, Card, PageHeader, formatDate } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { ExportButtons } from "@/components/export-buttons";
import { createMemberAction, resetPasswordAction, updateMemberAction } from "@/actions/team";
import { ROLE_LABEL, type Role } from "@/lib/budget-status";

export const metadata = { title: "Equipe" };

const ROLE_HELP: Record<Role, string> = {
  OWNER: "Acesso total: preços, site, equipe e todos os orçamentos.",
  MANAGER: "Aprova e envia orçamentos dele e da equipe, cuida das obras.",
  COLLABORATOR: "Cria orçamentos e envia para o gestor aprovar.",
};

type Dept = { id: string; name: string; active: boolean };

function tenure(start: string) {
  const d = new Date(start + "T12:00:00");
  const months = Math.max(0, (new Date().getFullYear() - d.getFullYear()) * 12 + new Date().getMonth() - d.getMonth());
  if (months < 1) return "menos de 1 mês";
  if (months < 12) return `${months} ${months === 1 ? "mês" : "meses"}`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return `${y} ${y === 1 ? "ano" : "anos"}${m ? ` e ${m} ${m === 1 ? "mês" : "meses"}` : ""}`;
}

function DeptSelect({ depts, value }: { depts: Dept[]; value?: string | null }) {
  return (
    <select name="departmentId" defaultValue={value ?? ""} className="input">
      <option value="">Sem departamento</option>
      {depts
        .filter((d) => d.active || d.id === value)
        .map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
    </select>
  );
}

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ depto?: string }> }) {
  const ctx = await requireCompany(["OWNER"]);
  const { depto } = await searchParams;
  const [team, depts, nextCode] = await Promise.all([listTeam(ctx.companyId), listDepartments(ctx.companyId), nextEmployeeCode(ctx.companyId)]);
  const managers = team.filter((t) => t.role !== "COLLABORATOR" && t.active);
  const shown = depto ? team.filter((t) => (depto === "sem" ? !t.departmentId : t.departmentId === depto)) : team;
  const mailOn = emailConfigured();
  const plan = await companyPlan(ctx.companyId);
  const activeCount = team.filter((t) => t.active).length;
  const full = plan.limit !== null && activeCount >= plan.limit;

  return (
    <>
      <PageHeader
        title="Equipe"
        subtitle={`Quem acessa o sistema, o que cada um pode fazer e em qual departamento está. ${plan.limit !== null ? `${activeCount} de ${plan.limit} usuários do seu plano.` : `${activeCount} usuários ativos.`}`}
        actions={
          <>
            <ExportButtons kind="equipe" />
            <Link href="/app/empresa/equipe" className="btn-secondary">
              Departamentos e permissões
            </Link>
          </>
        }
      />
      {!mailOn && (
        <div className="mb-4">
          <Alert tone="warning">
            O envio de e-mail ainda não está configurado. Por enquanto, a senha temporária aparece na tela para você repassar à pessoa.
          </Alert>
        </div>
      )}
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href="/app/equipe" className={`rounded-full border px-3 py-1 ${!depto ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600"}`}>
          Todos <span className="opacity-60">{team.length}</span>
        </Link>
        {depts.map((d) => {
          const n = team.filter((t) => t.departmentId === d.id).length;
          return n ? (
            <Link key={d.id} href={`/app/equipe?depto=${d.id}`} className={`rounded-full border px-3 py-1 ${depto === d.id ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600"}`}>
              {d.name} <span className="opacity-60">{n}</span>
            </Link>
          ) : null;
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-3 lg:col-span-2">
          {shown.map((m) => (
            <details key={m.userId} className="card group">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-4 sm:items-center sm:px-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 font-medium">
                    <span className="font-mono text-xs text-slate-400">{m.employeeCode ?? "—"}</span>
                    {m.name} {m.userId === ctx.userId && <span className="text-xs text-slate-400">(você)</span>}
                    {!m.active && <Badge tone="red">Desativado</Badge>}
                    {m.mustChangePassword && m.active && <Badge tone="amber">Primeiro acesso pendente</Badge>}
                  </div>
                  <div className="truncate text-sm text-slate-500">
                    {[m.jobTitle, m.departmentName, m.email].filter(Boolean).join(" · ")}
                    {m.managerName ? ` · gestor: ${m.managerName}` : ""}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <Badge tone={m.role === "OWNER" ? "violet" : m.role === "MANAGER" ? "blue" : "gray"}>{ROLE_LABEL[m.role]}</Badge>
                  <div className="mt-1 hidden text-xs text-slate-400 sm:block">{m.lastLogin ? `Último acesso ${formatDate(m.lastLogin)}` : "Nunca acessou"}</div>
                </div>
              </summary>
              <div className="grid gap-6 border-t border-slate-100 p-5 md:grid-cols-2">
                <ActionForm action={updateMemberAction} success="Alterações salvas." className="space-y-3">
                  <input type="hidden" name="userId" value={m.userId} />
                  <div className="grid grid-cols-3 gap-3">
                    <label className="col-span-2 block">
                      <span className="label">Nome</span>
                      <input name="name" defaultValue={m.name} className="input" required />
                    </label>
                    <label className="block">
                      <span className="label">Matrícula</span>
                      <input name="employeeCode" defaultValue={m.employeeCode ?? ""} className="input font-mono" maxLength={20} />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="label">Departamento</span>
                      <DeptSelect depts={depts} value={m.departmentId} />
                    </label>
                    <label className="block">
                      <span className="label">Cargo</span>
                      <input name="jobTitle" defaultValue={m.jobTitle} className="input" maxLength={60} placeholder="Ex.: Orçamentista" />
                    </label>
                  </div>
                  <label className="block">
                    <span className="label">Data de admissão</span>
                    <input type="date" name="startDate" defaultValue={m.startDate ?? ""} className="input" />
                  </label>
                  <label className="block">
                    <span className="label">Acesso no sistema</span>
                    <select name="role" defaultValue={m.role} className="input">
                      {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                        <option key={r} value={r} disabled={r === "MANAGER" && !plan.features.managers && m.role !== "MANAGER"}>
                          {ROLE_LABEL[r]}
                          {r === "MANAGER" && !plan.features.managers ? " (plano Profissional)" : ""}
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
                  <p className="mt-1 text-sm text-slate-500">
                    Gera uma senha temporária {mailOn ? `e envia para ${m.email}` : ""}. As sessões abertas são encerradas e a pessoa cria a própria senha no próximo acesso.
                  </p>
                  <ActionForm
                    action={resetPasswordAction}
                    confirmText={`Gerar nova senha para ${m.name}?`}
                    className="mt-3"
                    refresh={false}
                    secret={{
                      field: "password",
                      label: `Não foi possível enviar o e-mail. Senha temporária de ${m.name}:`,
                      fallback: "Nova senha enviada para {email}.",
                    }}
                  >
                    <input type="hidden" name="userId" value={m.userId} />
                    <SubmitButton className="btn-secondary" pendingText="Gerando...">
                      {mailOn ? "Gerar e enviar nova senha" : "Gerar nova senha"}
                    </SubmitButton>
                  </ActionForm>
                  <dl className="mt-6 space-y-1 text-xs text-slate-500">
                    <div>Cadastrado no sistema em {formatDate(m.createdAt)}</div>
                    {m.startDate && (
                      <div>
                        Admissão em {formatDate(m.startDate + "T12:00:00")} · {tenure(m.startDate)} de casa
                      </div>
                    )}
                  </dl>
                </div>
              </div>
            </details>
          ))}
          {!shown.length && <p className="card p-6 text-center text-sm text-slate-500">Ninguém neste departamento.</p>}
        </div>

        <Card title="Adicionar pessoa">
          <ActionForm
            action={createMemberAction}
            className="space-y-3"
            resetOnSuccess
            secret={{
              field: "password",
              label: mailOn
                ? "Conta criada (matrícula {employeeCode}), mas o e-mail não saiu. Envie para {email} esta senha temporária:"
                : "Conta criada (matrícula {employeeCode}). Envie para {email} o endereço de login e esta senha temporária:",
              fallback: "Conta criada com a matrícula {employeeCode}. O login e a senha temporária foram enviados para {email}.",
            }}
          >
            <label className="block">
              <span className="label">Nome completo</span>
              <input name="name" required className="input" />
            </label>
            <label className="block">
              <span className="label">E-mail (login)</span>
              <input name="email" type="email" required className="input" />
              {mailOn && <span className="mt-1 block text-xs text-slate-500">O acesso será enviado para este e-mail.</span>}
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="label">Matrícula</span>
                <input name="employeeCode" className="input font-mono" placeholder={nextCode} maxLength={20} />
                <span className="mt-1 block text-xs text-slate-500">Vazio = {nextCode}</span>
              </label>
              <label className="block">
                <span className="label">Cargo</span>
                <input name="jobTitle" className="input" maxLength={60} />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="label">Departamento</span>
                <DeptSelect depts={depts} />
              </label>
              <label className="block">
                <span className="label">Admissão</span>
                <input type="date" name="startDate" className="input" />
              </label>
            </div>
            <label className="block">
              <span className="label">Acesso no sistema</span>
              <select name="role" defaultValue="COLLABORATOR" className="input">
                {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                  <option key={r} value={r} disabled={r === "MANAGER" && !plan.features.managers}>
                    {ROLE_LABEL[r]}
                    {r === "MANAGER" && !plan.features.managers ? " (plano Profissional)" : ""}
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
            {full && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Seu plano está completo ({plan.limit} usuários). Desative alguém ou{" "}
                <Link href="/app/plano" className="font-semibold underline">
                  veja como ter mais usuários
                </Link>
                .
              </p>
            )}
            <SubmitButton className="btn-primary w-full">{mailOn ? "Criar e enviar acesso" : "Criar acesso"}</SubmitButton>
          </ActionForm>
          <ul className="mt-6 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
            {(Object.keys(ROLE_HELP) as Role[]).map((r) => (
              <li key={r}>
                <strong className="text-slate-700">{ROLE_LABEL[r]}:</strong> {ROLE_HELP[r]}
              </li>
            ))}
            <li>
              <strong className="text-slate-700">Departamento</strong> serve só para organização e não muda o que a pessoa pode fazer.
            </li>
          </ul>
        </Card>
      </div>
    </>
  );
}
