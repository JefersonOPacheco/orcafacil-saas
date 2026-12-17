import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { Card, PageHeader, formatDate } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { resetOwnerPasswordAction, updateCompanyAction } from "@/actions/platform";
import { listTeam } from "@/server/team";
import { ROLE_LABEL } from "@/lib/budget-status";

export default async function CompanyAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [c] = await db.select().from(schema.companies).where(eq(schema.companies.id, id));
  if (!c) notFound();
  const [team, logs] = await Promise.all([
    listTeam(id),
    db.select().from(schema.auditLogs).where(eq(schema.auditLogs.companyId, id)).orderBy(desc(schema.auditLogs.createdAt)).limit(30),
  ]);
  return (
    <>
      <PageHeader title={c.name} back={{ href: "/plataforma", label: "Empresas" }} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Dados">
          <ActionForm action={updateCompanyAction} success="Salvo." className="space-y-3">
            <input type="hidden" name="id" value={c.id} />
            <label className="block">
              <span className="label">Nome</span>
              <input name="name" defaultValue={c.name} required className="input" />
            </label>
            <label className="block">
              <span className="label">Endereço (slug)</span>
              <input name="slug" defaultValue={c.slug} required className="input" />
              <span className="mt-1 block text-xs text-amber-700">Mudar o endereço quebra links antigos do site.</span>
            </label>
            <label className="block">
              <span className="label">Situação</span>
              <select name="status" defaultValue={c.status} className="input">
                <option value="ACTIVE">Ativa</option>
                <option value="SUSPENDED">Suspensa (bloqueia login e site)</option>
              </select>
            </label>
            <SubmitButton>Salvar</SubmitButton>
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
            secret={{ field: "password", label: "Nova senha temporária do administrador" }}
          >
            <input type="hidden" name="id" value={c.id} />
            <SubmitButton className="btn-secondary">Redefinir senha do administrador</SubmitButton>
          </ActionForm>
        </Card>
        <Card title="Atividade recente" className="lg:col-span-2" padded={false}>
          <table className="table-base">
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap text-xs text-slate-500">{formatDate(l.createdAt, true)}</td>
                  <td className="font-mono text-xs">{l.action}</td>
                  <td className="text-xs text-slate-500">{l.ip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </>
  );
}
