import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { Card, PageHeader, formatDate } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import {
  resetOwnerPasswordAction,
  setCompanyStatusAction,
  updateBillingAction,
  updateCompanyAction,
} from "@/actions/platform";
import { PLANS, USER_PACK, planOf, userLimit } from "@/lib/plans";
import { listTeam } from "@/server/team";
import { ROLE_LABEL } from "@/lib/budget-status";

export default async function CompanyAdminPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [c] = await db
    .select()
    .from(schema.companies)
    .where(eq(schema.companies.id, id));
  if (!c) notFound();
  const limit = userLimit(c.plan, c.extraUsers);
  const [team, logs] = await Promise.all([
    listTeam(id),
    db
      .select()
      .from(schema.auditLogs)
      .where(eq(schema.auditLogs.companyId, id))
      .orderBy(desc(schema.auditLogs.createdAt))
      .limit(30),
  ]);
  const activeCount = team.filter((m) => m.active).length;
  return (
    <>
      <PageHeader
        title={c.name}
        back={{ href: "/plataforma", label: "Empresas" }}
        subtitle={
          c.status === "SUSPENDED"
            ? "Suspensa: ninguém entra e o site está fora do ar."
            : `Ativa · plano ${planOf(c.plan).label}`
        }
        actions={
          <ActionForm
            action={setCompanyStatusAction}
            confirmText={
              c.status === "ACTIVE"
                ? `Suspender ${c.name}? Ninguém da empresa consegue entrar e o site sai do ar.`
                : `Reativar ${c.name}?`
            }
          >
            <input type="hidden" name="id" value={c.id} />
            <input
              type="hidden"
              name="status"
              value={c.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"}
            />
            <SubmitButton
              className={c.status === "ACTIVE" ? "btn-danger" : "btn-primary"}
            >
              {c.status === "ACTIVE" ? "Suspender empresa" : "Reativar empresa"}
            </SubmitButton>
          </ActionForm>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Dados">
          <ActionForm
            action={updateCompanyAction}
            success="Salvo."
            className="space-y-3"
          >
            <input type="hidden" name="id" value={c.id} />
            <label className="block">
              <span className="label">Nome</span>
              <input
                name="name"
                defaultValue={c.name}
                required
                className="input"
              />
            </label>
            <label className="block">
              <span className="label">Endereço (slug)</span>
              <input
                name="slug"
                defaultValue={c.slug}
                required
                className="input"
              />
              <span className="mt-1 block text-xs text-amber-700">
                Mudar o endereço quebra links antigos do site.
              </span>
            </label>
            <label className="block">
              <span className="label">Situação</span>
              <select name="status" defaultValue={c.status} className="input">
                <option value="ACTIVE">Ativa</option>
                <option value="SUSPENDED">
                  Suspensa (bloqueia login e site)
                </option>
              </select>
            </label>
            <SubmitButton>Salvar</SubmitButton>
          </ActionForm>
        </Card>
        <Card title="Plano e cobrança">
          <ActionForm
            action={updateBillingAction}
            success="Plano atualizado."
            className="space-y-3"
          >
            <input type="hidden" name="id" value={c.id} />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="label">Plano</span>
                <select name="plan" defaultValue={c.plan} className="input">
                  {Object.entries(PLANS).map(([k, p]) => (
                    <option key={k} value={k}>
                      {p.label}
                      {p.users
                        ? ` — até ${p.users} usuários`
                        : " — sem limite de usuários"}
                      {p.hidden ? " (fora da vitrine)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="label">Usuários extras contratados</span>
                <input
                  name="extraUsers"
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={c.extraUsers}
                  className="input"
                />
                <span className="mt-1 block text-xs text-slate-500">
                  Pacotes de {USER_PACK}: digite {USER_PACK}, {USER_PACK * 2}...
                </span>
              </label>
              <label className="block">
                <span className="label">Pago até</span>
                <input
                  name="paidUntil"
                  type="date"
                  defaultValue={c.paidUntil ?? ""}
                  className="input"
                />
              </label>
              <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
                <div className="text-xs text-slate-500">Usuários ativos</div>
                <div className="text-lg font-semibold">
                  {activeCount}
                  {limit !== null && (
                    <span className="text-slate-400"> / {limit}</span>
                  )}
                </div>
              </div>
            </div>
            <label className="flex items-start gap-2 rounded-lg border border-slate-200 p-3 text-sm">
              <input
                type="checkbox"
                name="siteEnabled"
                defaultChecked={c.siteEnabled}
                className="mt-0.5 h-4 w-4"
              />
              <span>
                <span className="font-medium">Site da empresa contratado</span>
                <span className="block text-xs text-slate-500">
                  Desligado: só o sistema. O endereço /{c.slug} sai do ar e o
                  menu vira “Minha marca” (logo, cores e contato das propostas).
                </span>
              </span>
            </label>
            <label className="block">
              <span className="label">Observações (só você vê)</span>
              <textarea
                name="billingNote"
                defaultValue={c.billingNote}
                maxLength={1000}
                className="input min-h-16"
                placeholder="Ex.: paga por Pix todo dia 10; implantação cobrada à parte."
              />
            </label>
            <p className="text-xs text-slate-500">{planOf(c.plan).summary}</p>
            <SubmitButton>Salvar plano</SubmitButton>
          </ActionForm>
        </Card>
        <Card title="Equipe">
          <ul className="space-y-2 text-sm">
            {team.map((m) => (
              <li key={m.userId} className="flex justify-between">
                <span>
                  {m.name} <span className="text-slate-400">· {m.email}</span>
                </span>
                <span className="text-slate-500">{ROLE_LABEL[m.role]}</span>
              </li>
            ))}
          </ul>
          <ActionForm
            action={resetOwnerPasswordAction}
            confirmText="Gerar nova senha para o administrador da empresa?"
            className="mt-4"
            refresh={false}
            secret={{
              field: "password",
              label: "Nova senha temporária do administrador",
            }}
          >
            <input type="hidden" name="id" value={c.id} />
            <SubmitButton className="btn-secondary">
              Redefinir senha do administrador
            </SubmitButton>
          </ActionForm>
        </Card>
        <Card
          title="Atividade recente"
          className="min-w-0 lg:col-span-2"
          padded={false}
        >
          <div className="overflow-x-auto">
            <table className="table-base">
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap text-xs text-slate-500">
                      {formatDate(l.createdAt, true)}
                    </td>
                    <td className="font-mono text-xs">{l.action}</td>
                    <td className="text-xs text-slate-500">{l.ip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
